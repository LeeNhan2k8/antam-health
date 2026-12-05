/* =====================================================================
 * FILE: js/accounts.js
 * MỤC ĐÍCH: Danh sách TÀI KHOẢN CÓ SẴN để đăng nhập ngay, không cần đăng ký.
 *   - Khi mở trang, các tài khoản dưới đây được tự động tạo (nếu chưa có)
 *     trong bộ lưu trữ của trình duyệt, kèm hồ sơ gia đình mẫu.
 *   - Trên màn Đăng nhập có khung "Tài khoản dùng sẵn": bấm vào để tự điền.
 *   - Tài khoản BÁC SĨ (DOCTOR_ACCOUNTS): mỗi bác sĩ trong danh sách DOCTORS có 1 tài khoản,
 *     mật khẩu chung DOCTOR_DEFAULT_PASSWORD. Đăng nhập bằng tài khoản bác sĩ sẽ vào giao diện bác sĩ.
 *   - Vài lịch hẹn mẫu (DEMO_APPOINTMENTS) để bác sĩ có bệnh nhân chờ khám ngay.
 * CÁCH SỬA: Thêm / bớt / đổi thông tin trong mảng PRESET_ACCOUNTS rồi tải lại trang.
 *   Nếu đổi mật khẩu của tài khoản đã được tạo trước đó, cần xóa dữ liệu cũ:
 *   mở trang -> F12 -> Console -> gõ  localStorage.clear()  -> Enter -> tải lại trang.
 * LƯU Ý BẢO MẬT: Mật khẩu ở đây là chữ thường, CHỈ dùng để chạy thử trên máy.
 *   Khi đưa lên máy chủ thật, hãy xóa file này và dòng <script> nạp nó trong index.html.
 * PHỤ THUỘC: data.js (MockServer, LocalDB, Utils) – phải nạp SAU data.js.
 * ===================================================================== */
'use strict';

/**
 * Danh sách tài khoản có sẵn.
 * - Các trường đầu giống hệt 9 trường của form Đăng ký.
 * - family: các thành viên gia đình tạo sẵn (bệnh nền dùng id trong CHRONIC_DISEASES của data.js).
 * - owner: chiều cao, cân nặng, bệnh nền, lưu ý của chính chủ tài khoản.
 */
const PRESET_ACCOUNTS = [
  {
    fullName: 'Nguyễn Văn An',
    username: 'admin',
    password: 'admin123',
    email: 'admin@antam.vn',
    dob: '1980-05-10',
    cccd: '001080001234',
    bhyt: 'DN4790123456789',
    phone: '0912345678',
    address: '25 Lê Lợi, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh',
    owner: {
      gender: 'Nam', height: 170, weight: 72,
      diseases: ['a-htn', 'a-lipid'], customDiseases: [],
      notes: 'Dị ứng Penicillin',
    },
    family: [
      {
        fullName: 'Trần Thị Lan', relation: 'Vợ', gender: 'Nữ', dob: '1984-09-21',
        height: 158, weight: 52, bhyt: '',
        diseases: ['a-ulcer'], customDiseases: [], notes: '',
      },
      {
        fullName: 'Nguyễn Minh Khôi', relation: 'Con trai', gender: 'Nam', dob: '2019-03-15',
        height: 115, weight: 20, bhyt: '',
        diseases: ['c-asthma', 'c-febrile'], customDiseases: [], notes: 'Dị ứng đạm sữa bò',
      },
      {
        fullName: 'Nguyễn Văn Bình', relation: 'Bố', gender: 'Nam', dob: '1950-01-01',
        height: 165, weight: 68, bhyt: '',
        diseases: ['e-stroke', 'e-cad', 'a-t2d'], customDiseases: [],
        notes: 'Đang dùng thuốc chống đông Warfarin, khó nghe tai trái',
      },
    ],
  },
  {
    fullName: 'Lê Thị Hồng',
    username: 'lethihong',
    password: 'hong2024',
    email: 'lethihong@gmail.com',
    dob: '1992-11-02',
    cccd: '079192004567',
    bhyt: '7912345678',
    phone: '0987654321',
    address: '102 Nguyễn Trãi, Phường 7, Quận 5, TP. Hồ Chí Minh',
    owner: {
      gender: 'Nữ', height: 160, weight: 50,
      diseases: [], customDiseases: [], notes: 'Đang mang thai 20 tuần',
    },
    family: [
      {
        fullName: 'Phạm Gia Hân', relation: 'Con gái', gender: 'Nữ', dob: '2021-07-08',
        height: 98, weight: 14, bhyt: '',
        diseases: ['c-g6pd', 'c-atopic'], customDiseases: [], notes: '',
      },
      {
        fullName: 'Lê Thị Mai', relation: 'Bà ngoại', gender: 'Nữ', dob: '1945-04-30',
        height: 150, weight: 45, bhyt: '',
        diseases: ['e-copd', 'e-osteo', 'e-dementia'], customDiseases: ['Đục thủy tinh thể'],
        notes: 'Đang thở oxy tại nhà 2 lít/phút',
      },
    ],
  },
];

/** Mật khẩu chung của mọi tài khoản bác sĩ dùng thử */
const DOCTOR_DEFAULT_PASSWORD = 'bacsi123';

/**
 * Tài khoản bác sĩ: username -> doctorId (id trong mảng DOCTORS của data.js).
 * Thêm bác sĩ mới: thêm vào DOCTORS trong data.js rồi thêm 1 dòng ở đây.
 */
const DOCTOR_ACCOUNTS = [
  { username: 'bs.minh', doctorId: 'dr-noi-1' },
  { username: 'bs.ha', doctorId: 'dr-noi-2' },
  { username: 'bs.hung', doctorId: 'dr-ngoai-1' },
  { username: 'bs.nam', doctorId: 'dr-ngoai-2' },
  { username: 'bs.lananh', doctorId: 'dr-nhi-1' },
  { username: 'bs.khoa', doctorId: 'dr-nhi-2' },
  { username: 'bs.mai', doctorId: 'dr-san-1' },
  { username: 'bs.hanh', doctorId: 'dr-san-2' },
  { username: 'bs.thang', doctorId: 'dr-tm-1' },
  { username: 'bs.trang', doctorId: 'dr-tm-2' },
  { username: 'bs.tai', doctorId: 'dr-tmh-1' },
  { username: 'bs.anh', doctorId: 'dr-dl-1' },
  { username: 'bs.long', doctorId: 'dr-tk-1' },
  { username: 'bs.son', doctorId: 'dr-cxk-1' },
  { username: 'bs.ngoc', doctorId: 'dr-mat-1' },
];

/** Tài khoản bác sĩ hiện nổi bật trên màn Đăng nhập (có sẵn bệnh nhân chờ khám) */
const DOCTOR_LOGIN_HINTS = ['bs.lananh', 'bs.thang'];

/**
 * Lịch hẹn mẫu tạo cho tài khoản bệnh nhân có sẵn (chỉ tạo 1 lần).
 * - patient: họ tên thành viên trong hồ sơ gia đình.
 * - Ngày khám = ngày làm việc gần nhất của bác sĩ (tính từ ngày mai), giờ = khung giờ trống đầu tiên.
 */
const DEMO_APPOINTMENTS = {
  admin: [
    { patient: 'Nguyễn Minh Khôi', type: 'hospital', doctorId: 'dr-nhi-1', payment: 'BHYT', reason: 'Ho, khò khè về đêm 3 ngày nay, đã xịt Ventolin 2 lần' },
    { patient: 'Nguyễn Văn Bình', type: 'hospital', doctorId: 'dr-tm-1', payment: 'Dịch vụ', reason: 'Đau tức ngực khi leo cầu thang, kiểm tra lại INR' },
  ],
  lethihong: [
    { patient: 'Phạm Gia Hân', type: 'tele', mode: 'chat', duration: '15', doctorId: 'dr-nhi-1', symptoms: 'Bé nổi mẩn đỏ, ngứa ở hai khuỷu tay và cổ 2 ngày nay, không sốt' },
  ],
};

/** Phiên bản dữ liệu mẫu: tăng số này nếu muốn tạo lại lịch hẹn mẫu cho dữ liệu cũ */
const DEMO_VERSION = 1;

const PresetAccounts = {
  /** Tạo các tài khoản có sẵn nếu trình duyệt chưa có */
  seed() {
    const users = LocalDB.getUsers();
    PRESET_ACCOUNTS.forEach((account) => {
      if (users[account.username.toLowerCase()]) return; // Đã có -> bỏ qua, giữ nguyên dữ liệu người dùng đã sửa
      try {
        // Tạo tài khoản bằng đúng hàm đăng ký của máy chủ giả lập (mật khẩu được băm)
        MockServer.register({ body: account });

        // Bổ sung hồ sơ sức khỏe của chủ tài khoản và các thành viên gia đình
        const username = account.username.toLowerCase();
        const data = LocalDB.getUserData(username);
        const owner = data.family.find((m) => m.isOwner);
        Object.assign(owner, MockServer.sanitizeMember({ ...owner, ...account.owner }), {
          fullName: owner.fullName, dob: owner.dob, relation: owner.relation,
        });
        account.family.forEach((member) => {
          data.family.push({ id: Utils.genId('mem'), isOwner: false, ...MockServer.sanitizeMember(member) });
        });
        LocalDB.saveUserData(username, data);
      } catch (error) {
        console.warn(`[Tài khoản có sẵn] Không tạo được "${account.username}":`, error.message);
      }
    });

    // Tài khoản bác sĩ
    DOCTOR_ACCOUNTS.forEach((account) => {
      if (LocalDB.getUsers()[account.username]) return;
      try {
        MockServer.createDoctorAccount({
          ...account,
          password: DOCTOR_DEFAULT_PASSWORD,
          email: `${account.username}@antam.vn`,
          phone: '',
        });
      } catch (error) {
        console.warn(`[Tài khoản bác sĩ] Không tạo được "${account.username}":`, error.message);
      }
    });

    PresetAccounts.seedDemoAppointments();
  },

  /** Ngày làm việc gần nhất của bác sĩ, bắt đầu từ ngày mai (tìm trong 14 ngày) */
  nextWorkDay(doctor) {
    for (let i = 1; i <= 14; i += 1) {
      const date = Utils.addDays(Utils.todayISO(), i);
      if (doctor.workDays.includes(new Date(`${date}T00:00:00`).getDay())) return date;
    }
    return null;
  },

  /** Tạo lịch hẹn mẫu cho tài khoản có sẵn (1 lần duy nhất, đánh dấu bằng demoVersion) */
  seedDemoAppointments() {
    Object.entries(DEMO_APPOINTMENTS).forEach(([username, list]) => {
      if (!LocalDB.getUsers()[username]) return;
      const data = LocalDB.getUserData(username);
      if (data.demoVersion >= DEMO_VERSION) return;
      data.demoVersion = DEMO_VERSION;
      LocalDB.saveUserData(username, data);

      // Đăng nhập tạm thời để dùng đúng hàm tạo lịch của máy chủ (kiểm tra trùng giờ, sinh mã phiếu)
      const token = `seed-${Utils.randomString(24, 'abcdefghijklmnopqrstuvwxyz0123456789')}`;
      MockServer.sessions.set(token, username);
      try {
        list.forEach((item) => {
          const doctor = DOCTOR_INDEX[item.doctorId];
          const patient = data.family.find((m) => m.fullName === item.patient);
          const date = doctor && PresetAccounts.nextWorkDay(doctor);
          if (!patient || !date) return;
          const busy = MockServer.doctorBusySlots({ params: [doctor.id], query: new URLSearchParams(`date=${date}`), token });
          const time = [...TIME_SLOTS.morning, ...TIME_SLOTS.afternoon].find((t) => !busy.includes(t));
          if (!time) return;
          const { patient: _name, ...fields } = item;
          MockServer.createAppointment({
            token,
            body: {
              ...fields,
              patientId: patient.id,
              specialty: doctor.specialty,
              date,
              time,
              // Phí & địa điểm tính giống hệt khi đặt bằng giao diện
              fee: item.type === 'tele' ? doctor.teleFee : (item.payment === 'Dịch vụ' ? doctor.fee : 0),
              location: item.type === 'tele' ? 'Chat trực tuyến trên ứng dụng' : SPECIALTY_INDEX[doctor.specialty].room,
            },
          });
        });
      } catch (error) {
        console.warn(`[Lịch hẹn mẫu] Không tạo được cho "${username}":`, error.message);
      } finally {
        MockServer.sessions.delete(token);
      }
    });
  },

  /** Hiện khung "Tài khoản dùng sẵn" trên màn Đăng nhập; bấm vào để tự điền */
  renderLoginHint() {
    const box = document.getElementById('preset-accounts');
    if (!box) return;
    const esc = Utils.escapeHTML;
    box.innerHTML = `
      <p class="preset-accounts__title">Tài khoản dùng sẵn (bấm để điền):</p>
      ${PRESET_ACCOUNTS.map((a) => `
        <button type="button" class="preset-account" data-preset-user="${esc(a.username)}" data-preset-pass="${esc(a.password)}">
          <strong>${esc(a.fullName)}</strong>
          <span>${esc(a.username)} / ${esc(a.password)}</span>
        </button>`).join('')}
      <p class="preset-accounts__title preset-accounts__title--doctor">Bác sĩ (mật khẩu chung: ${esc(DOCTOR_DEFAULT_PASSWORD)}):</p>
      ${DOCTOR_LOGIN_HINTS.map((username) => {
    const account = DOCTOR_ACCOUNTS.find((a) => a.username === username);
    const doctor = account && DOCTOR_INDEX[account.doctorId];
    if (!doctor) return '';
    return `
        <button type="button" class="preset-account preset-account--doctor" data-preset-user="${esc(username)}" data-preset-pass="${esc(DOCTOR_DEFAULT_PASSWORD)}">
          <strong>BS. ${esc(doctor.name)} · ${esc(SPECIALTY_INDEX[doctor.specialty].name)}</strong>
          <span>${esc(username)}</span>
        </button>`;
  }).join('')}
      <p class="preset-accounts__more">Các bác sĩ khác: ${DOCTOR_ACCOUNTS.filter((a) => !DOCTOR_LOGIN_HINTS.includes(a.username)).map((a) => esc(a.username)).join(', ')}</p>`;
    box.hidden = false;

    box.addEventListener('click', (e) => {
      const button = e.target.closest('[data-preset-user]');
      if (!button) return;
      document.getElementById('login-username').value = button.dataset.presetUser;
      document.getElementById('login-password').value = button.dataset.presetPass;
      document.getElementById('login-submit').focus();
    });
  },
};

// Tạo tài khoản ngay khi file được nạp; vẽ khung gợi ý khi trang đã sẵn sàng
PresetAccounts.seed();
document.addEventListener('DOMContentLoaded', () => PresetAccounts.renderLoginHint());
