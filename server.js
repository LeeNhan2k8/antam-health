/* =====================================================================
 * FILE: server.js
 * MỤC ĐÍCH: Máy chủ (backend) Node.js thuần – KHÔNG cần cài thư viện nào.
 *   1. Phục vụ trang web (index.html, css/, js/) cho trình duyệt.
 *   2. Cung cấp các API /api/... và LƯU MỌI DỮ LIỆU VÀO FILE:
 *        data/database.json  – tài khoản (mật khẩu đã băm), hồ sơ gia đình, lịch hẹn
 *        data/emails.log     – các email "đã gửi" (mật khẩu khôi phục) để quản trị xem
 *   3. Dùng lại đúng logic nghiệp vụ trong js/data.js (MockServer) nên trình duyệt
 *      và máy chủ luôn xử lý giống hệt nhau.
 * CÁCH CHẠY:  node server.js        (rồi mở http://localhost:3000)
 *   Đổi cổng:  PORT=8080 node server.js
 * YÊU CẦU: Node.js 18 trở lên (tải tại nodejs.org).
 * ===================================================================== */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { webcrypto } = require('crypto');

/* ---------------------------------------------------------------------
 * 1. CẤU HÌNH
 * ------------------------------------------------------------------- */
const PORT = Number(process.env.PORT) || 3000;
const ROOT = __dirname;                                   // Thư mục chứa trang web
const DATA_DIR = path.join(ROOT, 'data');                 // Thư mục chứa file dữ liệu
const DB_FILE = path.join(DATA_DIR, 'database.json');     // File lưu toàn bộ dữ liệu
const EMAIL_LOG = path.join(DATA_DIR, 'emails.log');      // File ghi email khôi phục mật khẩu
const MAX_BODY_BYTES = 100 * 1024;                        // Giới hạn dữ liệu gửi lên: 100KB

/** Các loại file tĩnh được phép tải và kiểu nội dung tương ứng */
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

/** Các file/thư mục KHÔNG BAO GIỜ được tải từ trình duyệt (chứa dữ liệu hoặc mã máy chủ) */
const BLOCKED_PATHS = ['data', 'server.js', 'package.json', 'node_modules', '.git'];

/* ---------------------------------------------------------------------
 * 2. "LOCALSTORAGE" GHI VÀO FILE
 *    MockServer trong data.js đọc/ghi qua localStorage; ở máy chủ ta thay
 *    bằng đối tượng có cùng cách dùng nhưng lưu vào data/database.json.
 * ------------------------------------------------------------------- */
fs.mkdirSync(DATA_DIR, { recursive: true });

/** Đọc database hiện có (hoặc tạo rỗng) */
function loadDatabase() {
  if (!fs.existsSync(DB_FILE)) return {};
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch (error) {
    // File hỏng: giữ lại bản lỗi để kiểm tra, bắt đầu database mới
    const backup = `${DB_FILE}.broken-${Date.now()}`;
    fs.renameSync(DB_FILE, backup);
    console.error(`[DB] File database bị lỗi, đã đổi tên thành ${backup}`);
    return {};
  }
}

const database = loadDatabase();

/** Ghi database ra file an toàn: ghi file tạm rồi đổi tên (tránh hỏng file nếu mất điện giữa chừng) */
function saveDatabase() {
  const tempFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(database, null, 2), 'utf8');
  fs.renameSync(tempFile, DB_FILE);
}

/** Đối tượng giả localStorage: getItem/setItem như trình duyệt, nhưng lưu vào file */
const fileStorage = {
  getItem(key) {
    return Object.prototype.hasOwnProperty.call(database, key) ? JSON.stringify(database[key]) : null;
  },
  setItem(key, value) {
    database[key] = JSON.parse(value);
    saveDatabase();
  },
};

/* ---------------------------------------------------------------------
 * 3. NẠP LOGIC NGHIỆP VỤ TỪ js/data.js (+ tài khoản có sẵn từ js/accounts.js)
 * ------------------------------------------------------------------- */
const sandbox = vm.createContext({
  localStorage: fileStorage,
  console,
  crypto: webcrypto,
  TextEncoder,
  URLSearchParams,
  setTimeout,
  document: { addEventListener() {} }, // accounts.js có gọi document – ở máy chủ thì bỏ qua
});
const businessCode = ['js/data.js', 'js/accounts.js']
  .filter((file) => fs.existsSync(path.join(ROOT, file)))
  .map((file) => fs.readFileSync(path.join(ROOT, file), 'utf8'))
  .join('\n;\n');
const { MockServer } = vm.runInContext(`${businessCode}\n;({ MockServer })`, sandbox, { filename: 'business-logic.js' });

/* ---------------------------------------------------------------------
 * 4. CHỐNG DÒ MẬT KHẨU: giới hạn số lần gọi API đăng nhập / quên mật khẩu
 * ------------------------------------------------------------------- */
const RATE_LIMIT = { windowMs: 60 * 1000, max: 15 };   // Tối đa 15 lần / phút / địa chỉ IP
const rateBuckets = new Map();                          // ip -> { count, resetAt }

function isRateLimited(ip) {
  const now = Date.now();
  const bucket = rateBuckets.get(ip);
  if (!bucket || bucket.resetAt < now) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT.windowMs });
    return false;
  }
  bucket.count += 1;
  return bucket.count > RATE_LIMIT.max;
}

// Dọn bộ đếm cũ mỗi 5 phút để không tốn bộ nhớ
setInterval(() => {
  const now = Date.now();
  rateBuckets.forEach((bucket, ip) => { if (bucket.resetAt < now) rateBuckets.delete(ip); });
}, 5 * 60 * 1000).unref();

/* ---------------------------------------------------------------------
 * 5. HÀM TRẢ KẾT QUẢ
 * ------------------------------------------------------------------- */
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'X-Frame-Options': 'SAMEORIGIN',
};

/** Trả dữ liệu JSON */
function sendJSON(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...SECURITY_HEADERS });
  res.end(JSON.stringify(payload));
}

/** Đọc phần thân (body) yêu cầu dạng JSON, có giới hạn dung lượng */
function readJSONBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Dữ liệu gửi lên quá lớn'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve(null);
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch (error) {
        reject(Object.assign(new Error('Dữ liệu gửi lên không đúng định dạng JSON'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

/* ---------------------------------------------------------------------
 * 6. XỬ LÝ API
 * ------------------------------------------------------------------- */
async function handleApi(req, res, url) {
  // Kiểm tra máy chủ còn sống (trình duyệt dùng để biết có lưu vào file được không)
  if (req.method === 'GET' && url.pathname === '/api/health') {
    sendJSON(res, 200, { data: { server: true } });
    return;
  }

  // Giới hạn tần suất cho các API xác thực
  const ip = req.socket.remoteAddress || 'unknown';
  if (url.pathname.startsWith('/api/auth/') && isRateLimited(ip)) {
    sendJSON(res, 429, { message: 'Bạn thao tác quá nhiều lần, vui lòng thử lại sau 1 phút' });
    return;
  }

  try {
    const body = ['POST', 'PUT', 'PATCH'].includes(req.method) ? await readJSONBody(req) : null;
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '') || null;
    const result = MockServer.handle(req.method, url.pathname + url.search, body, token);

    // Quên mật khẩu: KHÔNG trả mật khẩu tạm cho trình duyệt (ai biết email cũng lấy được).
    // Thay vào đó ghi "email đã gửi" vào data/emails.log để quản trị viên chuyển cho người dùng.
    if (url.pathname === '/api/auth/forgot-password') {
      const user = Object.values(JSON.parse(fileStorage.getItem('antam_users') || '{}'))
        .find((u) => u.username === result.username);
      const mail = [
        `[${new Date().toLocaleString('vi-VN')}] GỬI TỚI: ${user ? user.email : result.sentTo}`,
        'TIÊU ĐỀ: Mật khẩu khôi phục – An Tâm Health',
        `NỘI DUNG: Tài khoản "${result.username}" có mật khẩu tạm thời: ${result.demoTempPassword}`,
        '-----',
        '',
      ].join('\n');
      fs.appendFileSync(EMAIL_LOG, mail, 'utf8');
      sendJSON(res, 200, { data: { sentTo: result.sentTo } });
      return;
    }

    if (url.pathname === '/api/auth/register') console.log(`[Đăng ký] Tài khoản mới: ${result.user.username} – đã lưu vào ${DB_FILE}`);
    sendJSON(res, 200, { data: result });
  } catch (error) {
    // Lỗi nghiệp vụ (sai mật khẩu, trùng tài khoản...) có sẵn mã trạng thái
    const status = error.status || 500;
    if (status === 500) console.error('[Lỗi máy chủ]', error);
    sendJSON(res, status, {
      message: status === 500 ? 'Máy chủ gặp lỗi, vui lòng thử lại' : error.message,
      field: error.field || null,
    });
  }
}

/* ---------------------------------------------------------------------
 * 7. PHỤC VỤ FILE TĨNH (trang web)
 * ------------------------------------------------------------------- */
function serveStatic(req, res, url) {
  let relativePath = decodeURIComponent(url.pathname);
  if (relativePath === '/') relativePath = '/index.html';

  // Chặn truy cập ngoài thư mục web (../) và các file/thư mục dữ liệu
  const filePath = path.normalize(path.join(ROOT, relativePath));
  const firstSegment = path.relative(ROOT, filePath).split(path.sep)[0];
  const extension = path.extname(filePath).toLowerCase();
  if (!filePath.startsWith(ROOT + path.sep) || BLOCKED_PATHS.includes(firstSegment) || !MIME_TYPES[extension]) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', ...SECURITY_HEADERS });
    res.end('Không tìm thấy trang');
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', ...SECURITY_HEADERS });
      res.end('Không tìm thấy trang');
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME_TYPES[extension], 'Cache-Control': 'no-cache', ...SECURITY_HEADERS });
    res.end(content);
  });
}

/* ---------------------------------------------------------------------
 * 8. KHỞI ĐỘNG MÁY CHỦ
 * ------------------------------------------------------------------- */
const server = http.createServer((req, res) => {
  let url;
  try {
    url = new URL(req.url, 'http://localhost');
  } catch (error) {
    sendJSON(res, 400, { message: 'Đường dẫn không hợp lệ' });
    return;
  }
  if (url.pathname.startsWith('/api/')) {
    handleApi(req, res, url);
  } else if (req.method === 'GET' || req.method === 'HEAD') {
    serveStatic(req, res, url);
  } else {
    res.writeHead(405, SECURITY_HEADERS);
    res.end();
  }
});

server.listen(PORT, () => {
  const users = Object.values(JSON.parse(fileStorage.getItem('antam_users') || '{}'));
  const doctors = users.filter((u) => u.role === 'doctor').map((u) => u.username);
  const patients = users.filter((u) => u.role !== 'doctor').map((u) => u.username);
  console.log('==============================================');
  console.log(' An Tâm Health đang chạy!');
  console.log(` Mở trình duyệt: http://localhost:${PORT}`);
  console.log(` Dữ liệu lưu tại: ${DB_FILE}`);
  console.log(` Tài khoản bệnh nhân: ${patients.length} (${patients.join(', ')})`);
  console.log(` Tài khoản bác sĩ: ${doctors.length} (${doctors.join(', ')})`);
  console.log(' Nhấn Ctrl + C để tắt máy chủ.');
  console.log('==============================================');
});
