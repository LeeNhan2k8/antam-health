/* =====================================================================
 * FILE: js/auth.js
 * MỤC ĐÍCH: Module XÁC THỰC – xử lý Đăng nhập, Đăng ký (9 trường), Quên mật khẩu.
 *   - Kiểm tra hợp lệ (validate) từng ô nhập ngay khi người dùng gõ / rời ô.
 *   - Gọi API: POST /api/auth/login, /api/auth/register, /api/auth/forgot-password
 *   - Đăng nhập thành công -> chuyển quyền điều khiển cho App.onLogin() (app.js)
 * PHỤ THUỘC: data.js (Api, Utils, ApiError)
 * ===================================================================== */
'use strict';

const Auth = {
  /** Thông tin tài khoản đang đăng nhập (null nếu chưa đăng nhập) */
  currentUser: null,

  /* -------------------------------------------------------------------
   * BỘ QUY TẮC KIỂM TRA HỢP LỆ CHO 9 TRƯỜNG ĐĂNG KÝ
   * Mỗi hàm nhận giá trị ô nhập, trả về chuỗi lỗi ('' nếu hợp lệ).
   * ----------------------------------------------------------------- */
  registerRules: {
    // 1. Họ và tên: bắt buộc, chỉ chữ cái (có dấu) và khoảng trắng, ít nhất 2 từ
    'reg-fullname': (value) => {
      const v = value.trim();
      if (!v) return 'Vui lòng nhập họ và tên';
      if (!/^[\p{L}\s]+$/u.test(v)) return 'Họ tên chỉ gồm chữ cái và khoảng trắng';
      if (v.split(/\s+/).length < 2) return 'Vui lòng nhập đầy đủ họ và tên (ít nhất 2 từ)';
      if (v.length > 60) return 'Họ tên tối đa 60 ký tự';
      return '';
    },
    // 2. Tên tài khoản: 4–20 ký tự, chỉ chữ không dấu, số, dấu gạch dưới, dấu chấm
    'reg-username': (value) => {
      const v = value.trim();
      if (!v) return 'Vui lòng nhập tên tài khoản';
      if (!/^[a-zA-Z0-9_.]{4,20}$/.test(v)) return 'Tên tài khoản 4–20 ký tự, chỉ gồm chữ không dấu, số, dấu _ hoặc .';
      return '';
    },
    // 3. Mật khẩu: tối thiểu 6 ký tự, có cả chữ và số
    'reg-password': (value) => {
      if (!value) return 'Vui lòng nhập mật khẩu';
      if (value.length < 6) return 'Mật khẩu phải có ít nhất 6 ký tự';
      if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) return 'Mật khẩu cần có cả chữ cái và chữ số';
      return '';
    },
    // 4. Email: đúng định dạng ten@ten-mien.duoi
    'reg-email': (value) => {
      const v = value.trim();
      if (!v) return 'Vui lòng nhập email';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'Email không đúng định dạng (VD: ten@gmail.com)';
      return '';
    },
    // 5. Ngày sinh: không ở tương lai, tuổi không quá 120
    'reg-dob': (value) => {
      if (!value) return 'Vui lòng chọn ngày sinh';
      if (value > Utils.todayISO()) return 'Ngày sinh không được ở tương lai';
      if (Utils.calcAge(value) > 120) return 'Ngày sinh không hợp lệ';
      return '';
    },
    // 6. CCCD: đúng 12 chữ số
    'reg-cccd': (value) => {
      if (!value) return 'Vui lòng nhập số CCCD';
      if (!/^\d{12}$/.test(value)) return 'Số CCCD phải gồm đủ 12 chữ số';
      return '';
    },
    // 7. BHYT: mã 15 ký tự (2 chữ cái + 1 số mức hưởng 1–5 + 12 số) hoặc mã số BHXH 10 số
    'reg-bhyt': (value) => Auth.validateBHYT(value, true),
    // 8. Số điện thoại di động Việt Nam: 10 số, bắt đầu 03/05/07/08/09
    'reg-phone': (value) => Auth.validatePhone(value),
    // 9. Địa chỉ: tối thiểu 10 ký tự để đủ chi tiết
    'reg-address': (value) => Auth.validateAddress(value),
  },

  /** Kiểm tra mã thẻ BHYT Việt Nam (dùng lại ở hồ sơ gia đình) */
  validateBHYT(value, required) {
    const v = String(value || '').trim().toUpperCase();
    if (!v) return required ? 'Vui lòng nhập mã thẻ BHYT' : '';
    const oldFormat = /^[A-Z]{2}[1-5]\d{12}$/; // VD: DN4790123456789
    const ssnFormat = /^\d{10}$/;               // Mã số BHXH trên VssID
    if (!oldFormat.test(v) && !ssnFormat.test(v)) {
      return 'Mã BHYT gồm 15 ký tự (2 chữ cái + 13 số, ký tự thứ 3 từ 1–5) hoặc 10 chữ số BHXH';
    }
    return '';
  },

  /** Kiểm tra số điện thoại di động Việt Nam */
  validatePhone(value) {
    if (!value) return 'Vui lòng nhập số điện thoại';
    if (!/^\d{10}$/.test(value)) return 'Số điện thoại phải gồm đủ 10 chữ số';
    if (!/^0(3|5|7|8|9)/.test(value)) return 'Số điện thoại phải bắt đầu bằng 03, 05, 07, 08 hoặc 09';
    return '';
  },

  /** Kiểm tra địa chỉ chi tiết */
  validateAddress(value) {
    const v = String(value || '').trim();
    if (!v) return 'Vui lòng nhập địa chỉ nhà';
    if (v.length < 10) return 'Địa chỉ quá ngắn – vui lòng ghi rõ số nhà, đường, phường/xã, tỉnh/thành';
    return '';
  },

  /* -------------------------------------------------------------------
   * KHỞI TẠO: gắn sự kiện cho toàn bộ màn hình xác thực
   * ----------------------------------------------------------------- */
  init() {
    // Chuyển giữa Đăng nhập / Đăng ký / Quên mật khẩu
    document.querySelectorAll('[data-auth-goto]').forEach((btn) => {
      btn.addEventListener('click', () => Auth.showView(btn.dataset.authGoto));
    });

    // Nút con mắt ẩn/hiện mật khẩu (dùng chung cho mọi ô mật khẩu)
    document.querySelectorAll('.toggle-password').forEach((btn) => {
      btn.addEventListener('click', () => Auth.togglePassword(btn));
    });

    // Chỉ cho phép gõ chữ số vào ô CCCD và SĐT; tự in hoa mã BHYT
    Auth.restrictDigits(document.getElementById('reg-cccd'));
    Auth.restrictDigits(document.getElementById('reg-phone'));
    document.getElementById('reg-bhyt').addEventListener('input', (e) => {
      e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    });

    // Không cho chọn ngày sinh ở tương lai
    document.getElementById('reg-dob').max = Utils.todayISO();

    // Kiểm tra từng ô đăng ký khi rời ô, và kiểm tra lại khi đang sửa ô bị lỗi
    Object.keys(Auth.registerRules).forEach((id) => {
      const input = document.getElementById(id);
      input.addEventListener('blur', () => Auth.validateField(id));
      input.addEventListener('input', () => {
        if (input.closest('.form-group').classList.contains('has-error')) Auth.validateField(id);
      });
    });

    // Xóa lỗi đăng nhập khi người dùng sửa lại
    ['login-username', 'login-password', 'forgot-email'].forEach((id) => {
      document.getElementById(id).addEventListener('input', () => Auth.setFieldError(id, ''));
    });

    // Hiển thị nơi lưu dữ liệu (máy chủ -> file data/database.json, hoặc trình duyệt)
    Api.useServer().then((onServer) => {
      const el = document.getElementById('storage-mode');
      el.textContent = onServer
        ? '● Đã kết nối máy chủ – tài khoản được lưu vào file trên máy chủ'
        : '● Chế độ chạy thử – dữ liệu chỉ lưu trong trình duyệt này';
      el.classList.toggle('storage-mode--server', onServer);
    });

    // Nhấn chuột vào nút gửi không làm ô đang nhập mất focus: tránh dòng lỗi (do sự kiện blur)
    // hiện ra đẩy nút xuống dưới khiến cú bấm bị trượt
    document.querySelectorAll('#auth-screen button[type=submit]').forEach((btn) => {
      btn.addEventListener('mousedown', (e) => e.preventDefault());
    });

    // Gửi các biểu mẫu
    document.getElementById('login-form').addEventListener('submit', (e) => Auth.handleLogin(e));
    document.getElementById('register-form').addEventListener('submit', (e) => Auth.handleRegister(e));
    document.getElementById('forgot-form').addEventListener('submit', (e) => Auth.handleForgot(e));
  },

  /** Lọc bỏ mọi ký tự không phải số khi người dùng gõ */
  restrictDigits(input) {
    input.addEventListener('input', () => {
      input.value = input.value.replace(/\D/g, '');
    });
  },

  /* -------------------------------------------------------------------
   * HIỂN THỊ & TIỆN ÍCH GIAO DIỆN
   * ----------------------------------------------------------------- */

  /** Hiển thị 1 trong 3 màn: 'login' | 'register' | 'forgot' */
  showView(name) {
    document.querySelectorAll('.auth-view').forEach((view) => {
      view.classList.toggle('is-active', view.dataset.authView === name);
    });
    // Tab trên cùng: màn Quên mật khẩu thuộc nhóm Đăng nhập
    const tabName = name === 'forgot' ? 'login' : name;
    document.querySelectorAll('.auth-tab').forEach((tab) => {
      const active = tab.dataset.authGoto === tabName;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
    });
    // Ẩn các thông báo cũ khi chuyển màn
    ['login-alert', 'register-alert', 'forgot-alert'].forEach((id) => Auth.hideAlert(id));
    // Đưa con trỏ vào ô đầu tiên của màn mới
    const firstInput = document.querySelector(`.auth-view[data-auth-view="${name}"] input`);
    if (firstInput) firstInput.focus();
  },

  /** Đổi ô mật khẩu giữa dạng ẩn (••••) và dạng chữ thường */
  togglePassword(button) {
    const input = document.getElementById(button.dataset.target);
    const willShow = input.type === 'password';
    input.type = willShow ? 'text' : 'password';
    button.setAttribute('aria-label', willShow ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
    button.querySelector('use').setAttribute('href', willShow ? '#i-eye-off' : '#i-eye');
  },

  /** Hiển thị / xóa dòng lỗi bên dưới một ô nhập */
  setFieldError(inputId, message) {
    const input = document.getElementById(inputId);
    const group = input.closest('.form-group');
    const errorEl = document.querySelector(`[data-error-for="${inputId}"]`);
    if (errorEl) errorEl.textContent = message;
    if (group) group.classList.toggle('has-error', Boolean(message));
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
  },

  /** Kiểm tra 1 ô đăng ký theo quy tắc, trả về true nếu hợp lệ */
  validateField(inputId) {
    const input = document.getElementById(inputId);
    const message = Auth.registerRules[inputId](input.value);
    Auth.setFieldError(inputId, message);
    return !message;
  },

  /** Hiện hộp thông báo của form (type: 'error' | 'success' | 'info') */
  showAlert(alertId, message, type = 'error') {
    const alert = document.getElementById(alertId);
    alert.className = `alert alert--${type}`;
    alert.innerHTML = `${Utils.icon(type === 'success' ? 'check' : 'alert')}<span>${Utils.escapeHTML(message)}</span>`;
    alert.hidden = false;
  },

  /** Ẩn hộp thông báo của form */
  hideAlert(alertId) {
    const alert = document.getElementById(alertId);
    if (alert) alert.hidden = true;
  },

  /** Bật / tắt trạng thái "đang xử lý" của nút gửi (chống bấm nhiều lần) */
  setLoading(buttonId, isLoading) {
    const button = document.getElementById(buttonId);
    button.disabled = isLoading;
    button.classList.toggle('is-loading', isLoading);
  },

  /* -------------------------------------------------------------------
   * XỬ LÝ ĐĂNG NHẬP
   * ----------------------------------------------------------------- */
  async handleLogin(event) {
    event.preventDefault();
    Auth.hideAlert('login-alert');

    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;

    // Kiểm tra bỏ trống
    let valid = true;
    if (!username) { Auth.setFieldError('login-username', 'Vui lòng nhập tên tài khoản'); valid = false; }
    if (!password) { Auth.setFieldError('login-password', 'Vui lòng nhập mật khẩu'); valid = false; }
    if (!valid) return;

    Auth.setLoading('login-submit', true);
    try {
      // Gọi API đăng nhập
      const { token, user } = await Api.request('POST', '/api/auth/login', { username, password });
      Api.token = token;
      Auth.currentUser = user;
      document.getElementById('login-form').reset();
      await App.onLogin(user);
    } catch (error) {
      // Lỗi trả về: "Không tìm thấy tài khoản trên hệ thống" hoặc "Sai mật khẩu, vui lòng thử lại"
      Auth.showAlert('login-alert', error.message, 'error');
      if (error.field) {
        Auth.setFieldError(error.field, error.message);
        document.getElementById(error.field).focus();
      }
    } finally {
      Auth.setLoading('login-submit', false);
    }
  },

  /* -------------------------------------------------------------------
   * XỬ LÝ ĐĂNG KÝ
   * ----------------------------------------------------------------- */
  async handleRegister(event) {
    event.preventDefault();
    Auth.hideAlert('register-alert');

    // Kiểm tra toàn bộ 9 trường, ghi nhận ô lỗi đầu tiên để đưa con trỏ tới
    const fieldIds = Object.keys(Auth.registerRules);
    const invalidIds = fieldIds.filter((id) => !Auth.validateField(id));
    if (invalidIds.length > 0) {
      Auth.showAlert('register-alert', `Còn ${invalidIds.length} ô chưa hợp lệ, vui lòng kiểm tra lại các ô được tô đỏ.`);
      document.getElementById(invalidIds[0]).focus();
      return;
    }

    // Gom dữ liệu gửi lên máy chủ
    const value = (id) => document.getElementById(id).value;
    const payload = {
      fullName: value('reg-fullname').trim().replace(/\s+/g, ' '),
      username: value('reg-username').trim(),
      password: value('reg-password'),
      email: value('reg-email').trim(),
      dob: value('reg-dob'),
      cccd: value('reg-cccd'),
      bhyt: value('reg-bhyt').trim().toUpperCase(),
      phone: value('reg-phone'),
      address: value('reg-address').trim(),
    };

    Auth.setLoading('register-submit', true);
    try {
      await Api.request('POST', '/api/auth/register', payload);
      // Thành công: chuyển về Đăng nhập, điền sẵn tên tài khoản
      document.getElementById('register-form').reset();
      Auth.showView('login');
      document.getElementById('login-username').value = payload.username;
      document.getElementById('login-password').focus();
      Auth.showAlert('login-alert', 'Đăng ký thành công! Vui lòng đăng nhập bằng tài khoản vừa tạo.', 'success');
    } catch (error) {
      Auth.showAlert('register-alert', error.message);
      if (error.field) {
        Auth.setFieldError(error.field, error.message);
        document.getElementById(error.field).focus();
      }
    } finally {
      Auth.setLoading('register-submit', false);
    }
  },

  /* -------------------------------------------------------------------
   * XỬ LÝ QUÊN MẬT KHẨU
   * ----------------------------------------------------------------- */
  async handleForgot(event) {
    event.preventDefault();
    Auth.hideAlert('forgot-alert');
    const resultBox = document.getElementById('forgot-result');
    resultBox.hidden = true;

    const email = document.getElementById('forgot-email').value.trim();
    const emailError = Auth.registerRules['reg-email'](email);
    if (emailError) {
      Auth.setFieldError('forgot-email', emailError);
      return;
    }

    Auth.setLoading('forgot-submit', true);
    try {
      const result = await Api.request('POST', '/api/auth/forgot-password', { email });
      // Hiển thị xác nhận đã gửi mail thành công
      resultBox.innerHTML = `
        <h3>${Utils.icon('mail')} Đã gửi email khôi phục!</h3>
        <p>Mật khẩu khôi phục đã được gửi tới <strong>${Utils.escapeHTML(result.sentTo)}</strong>.
           Vui lòng kiểm tra hộp thư (kể cả mục Thư rác / Spam) và đăng nhập lại, sau đó nên đổi mật khẩu mới.</p>
        ${result.demoTempPassword ? `
        <div class="demo-box">
          <strong>Chế độ chạy thử trên trình duyệt (chưa có máy chủ email):</strong><br>
          Tài khoản: <code>${Utils.escapeHTML(result.username)}</code> –
          Mật khẩu tạm thời: <code>${Utils.escapeHTML(result.demoTempPassword)}</code>
        </div>` : ''}`;
      resultBox.hidden = false;
      // Chế độ chạy thử: điền sẵn tên tài khoản cho bước đăng nhập tiếp theo
      if (result.username) document.getElementById('login-username').value = result.username;
    } catch (error) {
      Auth.showAlert('forgot-alert', error.message);
      if (error.field) Auth.setFieldError(error.field, error.message);
    } finally {
      Auth.setLoading('forgot-submit', false);
    }
  },

  /* -------------------------------------------------------------------
   * ĐĂNG XUẤT
   * ----------------------------------------------------------------- */
  async logout() {
    try {
      await Api.request('POST', '/api/auth/logout');
    } catch (error) {
      console.warn('[Auth] Lỗi khi đăng xuất:', error.message);
    }
    Api.token = null;
    Auth.currentUser = null;
    document.getElementById('forgot-result').hidden = true;
    Auth.showView('login');
  },
};
