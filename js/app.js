/* =====================================================================
 * FILE: js/app.js
 * MỤC ĐÍCH: BỘ ĐIỀU PHỐI CHÍNH của ứng dụng (nạp cuối cùng).
 *   - UI: tiện ích giao diện dùng chung (hộp thoại, thông báo toast, hộp xác nhận).
 *   - App: điều hướng giữa các trang con và 5 chức năng y tế cốt lõi:
 *       1. Đặt giờ khám tại bệnh viện
 *       2. Hẹn lịch tái khám (lần khám cũ / đơn thuốc cũ -> đặt nhanh)
 *       3. Tư vấn bác sĩ từ xa (Video / Chat)
 *       4. Khám tại nhà & Chăm sóc tại nhà
 *       5. Hồ sơ gia đình (giao cho family.js) + Lịch hẹn + Thông tin cá nhân
 *   - Khởi động ứng dụng khi trang tải xong (DOMContentLoaded).
 * PHỤ THUỘC: data.js, auth.js, family.js, emergency.js
 * ===================================================================== */
'use strict';

/* =====================================================================
 * PHẦN A. UI – TIỆN ÍCH GIAO DIỆN DÙNG CHUNG
 * ===================================================================== */
const UI = {
  /** Ngăn xếp các hộp thoại đang mở (để phím Esc đóng hộp trên cùng) */
  modalStack: [],

  /** Phần tử đang được chọn trước khi mở hộp thoại (để trả lại khi đóng) */
  lastFocus: [],

  /** Hàm "resolve" của hộp xác nhận đang chờ trả lời */
  confirmResolver: null,

  /** Gắn các sự kiện chung cho hộp thoại */
  init() {
    // Bấm nền mờ hoặc nút có data-close-modal -> đóng hộp thoại chứa nó
    document.addEventListener('click', (e) => {
      const closer = e.target.closest('[data-close-modal]');
      if (closer) UI.closeModal(closer.closest('.modal').id);
    });

    // Phím Esc đóng hộp thoại trên cùng
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && UI.modalStack.length) UI.closeModal(UI.modalStack[UI.modalStack.length - 1]);
    });

    // Hai nút của hộp xác nhận
    document.getElementById('confirm-ok').addEventListener('click', () => UI.resolveConfirm(true));
    document.getElementById('confirm-cancel').addEventListener('click', () => UI.resolveConfirm(false));
    document.getElementById('confirm-modal').addEventListener('modal:closed', () => UI.resolveConfirm(false));
  },

  /** Mở hộp thoại theo id */
  openModal(id) {
    const modal = document.getElementById(id);
    if (UI.modalStack.includes(id)) return;
    UI.lastFocus.push(document.activeElement);
    UI.modalStack.push(id);
    // Hộp thoại mở sau luôn nằm trên hộp thoại mở trước (VD: hộp xác nhận mở từ form kê đơn)
    modal.style.zIndex = String(100 + UI.modalStack.length);
    modal.hidden = false;
    document.body.classList.add('modal-open');
    // Đợi 1 khung hình để hiệu ứng trượt lên hoạt động
    requestAnimationFrame(() => modal.classList.add('is-open'));
    // Đưa con trỏ vào ô nhập / nút đầu tiên trong hộp thoại
    const focusTarget = modal.querySelector('.modal__body input:not([type=hidden]):not(:disabled), .modal__body select:not(:disabled), .modal__body textarea, .modal__dialog a, .modal__dialog button');
    if (focusTarget) setTimeout(() => focusTarget.focus(), 60);
  },

  /** Đóng hộp thoại theo id */
  closeModal(id) {
    const modal = document.getElementById(id);
    if (!modal || !UI.modalStack.includes(id)) return;
    modal.classList.remove('is-open');
    UI.modalStack = UI.modalStack.filter((m) => m !== id);
    if (!UI.modalStack.length) document.body.classList.remove('modal-open');
    // Chờ hiệu ứng trượt xuống xong mới ẩn hẳn
    setTimeout(() => { if (!modal.classList.contains('is-open')) modal.hidden = true; }, 220);
    modal.dispatchEvent(new CustomEvent('modal:closed'));
    const previous = UI.lastFocus.pop();
    if (previous && document.contains(previous)) previous.focus();
  },

  /** Đóng mọi hộp thoại đang mở */
  closeAllModals() {
    [...UI.modalStack].reverse().forEach((id) => UI.closeModal(id));
  },

  /** Hộp xác nhận thay cho window.confirm(); trả về Promise<boolean> */
  confirm(message, okLabel = 'Đồng ý') {
    document.getElementById('confirm-message').textContent = message;
    document.getElementById('confirm-ok').textContent = okLabel;
    UI.openModal('confirm-modal');
    return new Promise((resolve) => { UI.confirmResolver = resolve; });
  },

  /** Trả lời hộp xác nhận (chỉ trả lời 1 lần) */
  resolveConfirm(answer) {
    if (!UI.confirmResolver) return;
    const resolve = UI.confirmResolver;
    UI.confirmResolver = null;
    UI.closeModal('confirm-modal');
    resolve(answer);
  },

  /** Thông báo nhỏ tự biến mất (type: 'success' | 'error' | 'info') */
  toast(message, type = 'info') {
    const icons = { success: 'check', error: 'alert', info: 'bell' };
    const toast = document.createElement('div');
    toast.className = `toast toast--${type}`;
    toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
    toast.innerHTML = `${Utils.icon(icons[type] || 'bell')}<span>${Utils.escapeHTML(message)}</span>`;
    document.getElementById('toast-container').appendChild(toast);
    setTimeout(() => {
      toast.classList.add('is-leaving');
      setTimeout(() => toast.remove(), 300);
    }, 3600);
  },

  /** Bật / tắt trạng thái đang xử lý của nút */
  setLoading(button, isLoading) {
    button.disabled = isLoading;
    button.classList.toggle('is-loading', isLoading);
  },

  /** Hiện hộp thông báo bên trong form (phần tử có data-form-alert) */
  showFormAlert(form, message, type = 'error') {
    const alert = form.querySelector('[data-form-alert]');
    alert.className = `alert alert--${type}`;
    alert.innerHTML = `${Utils.icon(type === 'success' ? 'check' : 'alert')}<span>${Utils.escapeHTML(message)}</span>`;
    alert.hidden = false;
    alert.scrollIntoView({ behavior: 'smooth', block: 'center' });
  },

  /** Ẩn hộp thông báo của form */
  hideFormAlert(form) {
    const alert = form.querySelector('[data-form-alert]');
    if (alert) alert.hidden = true;
  },
};

/* =====================================================================
 * PHẦN B. APP – BỘ ĐIỀU PHỐI CHÍNH
 * ===================================================================== */
const App = {
  /** Trạng thái dữ liệu của phiên làm việc */
  state: {
    appointments: [],          // Tất cả lịch hẹn
    history: [],               // Lịch sử khám (để tái khám)
    apptFilter: 'upcoming',    // Bộ lọc đang chọn ở trang Lịch hẹn
    currentView: 'home',       // Trang con đang hiển thị
    selectedSlots: {},         // Khung giờ đang chọn theo từng form: { booking: '08:00', ... }
    slotRequestIds: {},        // Chống hiển thị nhầm khi tải khung giờ chồng chéo
  },

  /** Cấu hình các bộ chọn "chuyên khoa -> bác sĩ -> ngày -> giờ" dùng chung */
  slotForms: {
    booking: { specialty: 'booking-specialty', doctor: 'booking-doctor', info: 'booking-doctor-info', date: 'booking-date', slots: 'booking-slots', feeKind: 'fee' },
    tele: { specialty: 'tele-specialty', doctor: 'tele-doctor', info: 'tele-doctor-info', date: 'tele-date', slots: 'tele-slots', feeKind: 'teleFee' },
    revisit: { specialty: null, doctor: null, info: null, date: 'rv-date', slots: 'rv-slots', feeKind: 'fee' },
  },

  /** Bác sĩ cố định của form tái khám (lấy từ lần khám cũ) */
  revisitDoctorId: null,

  /* -------------------------------------------------------------------
   * KHỞI ĐỘNG
   * ----------------------------------------------------------------- */
  init() {
    UI.init();
    Auth.init();
    Family.init();
    Emergency.init();
    Doctor.init();

    App.bindNavigation();
    App.fillStaticOptions();
    App.bindSlotForms();
    App.bindBookingForm();
    App.bindTeleForm();
    App.bindHomeServiceForms();
    App.bindRevisit();
    App.bindAppointments();
    App.bindProfile();

    // Yêu cầu: luôn mở trang Đăng nhập đầu tiên
    document.getElementById('auth-screen').hidden = false;
    document.getElementById('app-screen').hidden = true;
    document.getElementById('login-username').focus();
  },

  /** Được gọi từ auth.js khi đăng nhập thành công */
  async onLogin(user) {
    // Tài khoản bác sĩ -> chuyển sang giao diện bác sĩ (doctor.js)
    if (user.role === 'doctor') {
      await Doctor.start(user);
      return;
    }

    // Ẩn màn xác thực, hiện trang chính + nút cấp cứu
    document.getElementById('auth-screen').hidden = true;
    document.getElementById('app-screen').hidden = false;
    document.getElementById('emergency-fab').hidden = false;

    App.applyDateLimits();
    try {
      // Tải song song dữ liệu gia đình, lịch hẹn, lịch sử khám
      const [appointments, history] = await Promise.all([
        Api.request('GET', '/api/appointments'),
        Api.request('GET', '/api/medical-history'),
        Family.load(),
      ]);
      App.state.appointments = appointments;
      App.state.history = history;
    } catch (error) {
      UI.toast(`Không tải được dữ liệu: ${error.message}`, 'error');
    }
    App.showView('home');
    UI.toast(`Chào mừng ${user.fullName} quay lại!`, 'success');
  },

  /** Đăng xuất: hỏi xác nhận, dọn dữ liệu, về màn đăng nhập */
  async logout() {
    const agreed = await UI.confirm('Bạn có chắc muốn đăng xuất khỏi tài khoản?', 'Đăng xuất');
    if (!agreed) return;
    await Auth.logout();
    UI.closeAllModals();
    App.state.appointments = [];
    App.state.history = [];
    Family.members = [];
    Emergency.selectedId = 'owner';
    document.querySelectorAll('#app-screen form').forEach((form) => form.reset());
    App.fillDoctorOptions('booking', '');
    App.fillDoctorOptions('tele', '');
    document.getElementById('app-screen').hidden = true;
    document.getElementById('emergency-fab').hidden = true;
    document.getElementById('auth-screen').hidden = false;
  },

  /* -------------------------------------------------------------------
   * ĐIỀU HƯỚNG GIỮA CÁC TRANG CON
   * ----------------------------------------------------------------- */
  bindNavigation() {
    document.addEventListener('click', (e) => {
      // Ô "+ Thêm" trên dải gia đình ở trang chủ
      if (e.target.closest('[data-add-member]')) {
        Family.openForm();
        return;
      }
      const goButton = e.target.closest('[data-go]');
      if (!goButton) return;
      // Nếu nút nằm trong hộp thoại -> đóng hộp thoại trước
      const modal = goButton.closest('.modal');
      if (modal) UI.closeModal(modal.id);
      // Nút mở thẳng tab Khám / Chăm sóc tại nhà
      if (goButton.dataset.homeTabOpen) App.switchHomeTab(goButton.dataset.homeTabOpen);
      App.showView(goButton.dataset.go);
    });
  },

  /** Hiển thị 1 trang con và cập nhật dữ liệu của trang đó */
  showView(name) {
    App.state.currentView = name;
    document.querySelectorAll('#app-screen .view').forEach((view) => {
      view.classList.toggle('is-active', view.dataset.view === name);
    });
    // Tô sáng mục tương ứng trên thanh điều hướng
    document.querySelectorAll('#app-screen .nav-item').forEach((item) => {
      item.classList.toggle('is-active', item.dataset.go === name);
    });
    window.scrollTo({ top: 0, behavior: 'auto' });

    // Làm mới dữ liệu riêng của từng trang
    const renderers = {
      home: App.renderHome,
      revisit: App.renderRevisit,
      appointments: App.renderAppointments,
      family: Family.renderList,
      profile: App.renderProfile,
      homeservice: App.renderHomeService,
      booking: App.updateBookingPaymentNote,
    };
    if (renderers[name]) renderers[name]();
  },

  /** Đi đến trang đặt khám với người khám chọn sẵn (gọi từ thẻ thành viên) */
  goBookingFor(memberId) {
    App.showView('booking');
    document.getElementById('booking-patient').value = memberId;
    App.updateBookingPaymentNote();
  },

  /* -------------------------------------------------------------------
   * DỮ LIỆU DÙNG CHUNG CHO CÁC Ô CHỌN
   * ----------------------------------------------------------------- */

  /** Đổ các lựa chọn cố định (chuyên khoa, khung giờ tại nhà, dịch vụ) */
  fillStaticOptions() {
    const esc = Utils.escapeHTML;

    // Ô chọn chuyên khoa
    const specialtyOptions = '<option value="">— Chọn chuyên khoa —</option>'
      + SPECIALTIES.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('');
    document.querySelectorAll('[data-specialty-select]').forEach((select) => { select.innerHTML = specialtyOptions; });

    // Ô chọn khung giờ dịch vụ tại nhà
    const windowOptions = '<option value="">— Chọn khung giờ —</option>'
      + HOME_TIME_WINDOWS.map((w) => `<option value="${w.id}">${esc(w.label)}</option>`).join('');
    document.querySelectorAll('[data-window-select]').forEach((select) => { select.innerHTML = windowOptions; });

    // Danh sách dịch vụ khám tại nhà (khám tổng quát luôn được chọn)
    document.getElementById('hv-services').innerHTML = HOME_VISIT_SERVICES.map((service) => `
      <label class="checkbox-line">
        <input type="checkbox" name="hv-service" value="${service.id}" ${service.price === 0 ? 'checked disabled' : ''}>
        <span>${esc(service.name)}</span>
        <span class="price">${service.price ? `+${Utils.formatCurrency(service.price)}` : esc(service.note)}</span>
      </label>`).join('');

    // Danh sách dịch vụ chăm sóc tại nhà
    document.getElementById('hc-service').innerHTML = '<option value="">— Chọn dịch vụ —</option>'
      + HOME_CARE_SERVICES.map((s) => `<option value="${s.id}">${esc(s.name)} – ${Utils.formatCurrency(s.price)}/buổi</option>`).join('');
  },

  /** Giới hạn ô chọn ngày: từ hôm nay đến 60 ngày tới */
  applyDateLimits() {
    const today = Utils.todayISO();
    const maxDate = Utils.addDays(today, 60);
    document.querySelectorAll('[data-min-today]').forEach((input) => {
      input.min = today;
      input.max = maxDate;
    });
  },

  /** Cập nhật mọi ô "chọn bệnh nhân": Chủ tài khoản + toàn bộ thành viên gia đình */
  refreshPatientSelects() {
    const esc = Utils.escapeHTML;
    const options = Family.members.map((member) => {
      const info = Family.describe(member);
      return `<option value="${esc(member.id)}">${esc(member.fullName)} (${esc(member.relation)} · ${esc(info.ageText)})</option>`;
    }).join('');
    document.querySelectorAll('[data-patient-select]').forEach((select) => {
      const previous = select.value;
      select.innerHTML = options;
      // Giữ lựa chọn cũ nếu người đó vẫn còn trong danh sách
      if (Family.getById(previous)) select.value = previous;
    });
  },

  /** Lấy giá trị radio đang chọn theo tên nhóm */
  radioValue(name) {
    return document.querySelector(`input[name="${name}"]:checked`)?.value || '';
  },

  /* -------------------------------------------------------------------
   * BỘ CHỌN CHUYÊN KHOA -> BÁC SĨ -> NGÀY -> KHUNG GIỜ (dùng chung)
   * ----------------------------------------------------------------- */
  bindSlotForms() {
    Object.entries(App.slotForms).forEach(([key, cfg]) => {
      // Đổi chuyên khoa -> nạp danh sách bác sĩ của khoa
      if (cfg.specialty) {
        document.getElementById(cfg.specialty).addEventListener('change', (e) => {
          App.fillDoctorOptions(key, e.target.value);
        });
      }
      // Đổi bác sĩ -> hiện thông tin bác sĩ + tải lại khung giờ
      if (cfg.doctor) {
        document.getElementById(cfg.doctor).addEventListener('change', () => {
          App.renderDoctorInfo(key);
          App.renderSlots(key);
        });
      }
      // Đổi ngày -> tải lại khung giờ
      document.getElementById(cfg.date).addEventListener('change', () => App.renderSlots(key));

      // Bấm chọn khung giờ / bấm gợi ý ngày làm việc kế tiếp
      document.getElementById(cfg.slots).addEventListener('click', (e) => {
        const slot = e.target.closest('.slot');
        if (slot && !slot.disabled) {
          App.state.selectedSlots[key] = slot.dataset.time;
          e.currentTarget.querySelectorAll('.slot').forEach((s) => {
            const selected = s === slot;
            s.classList.toggle('is-selected', selected);
            s.setAttribute('aria-pressed', String(selected));
          });
        }
        const suggest = e.target.closest('[data-suggest-date]');
        if (suggest) {
          document.getElementById(cfg.date).value = suggest.dataset.suggestDate;
          App.renderSlots(key);
        }
      });
    });
  },

  /** Lấy id bác sĩ đang chọn của 1 form */
  currentDoctorId(key) {
    const cfg = App.slotForms[key];
    return cfg.doctor ? document.getElementById(cfg.doctor).value : App.revisitDoctorId;
  },

  /** Nạp danh sách bác sĩ theo chuyên khoa */
  fillDoctorOptions(key, specialtyId, selectedDoctorId = '') {
    const cfg = App.slotForms[key];
    const select = document.getElementById(cfg.doctor);
    const doctors = DOCTORS.filter((d) => d.specialty === specialtyId);
    select.disabled = !specialtyId;
    select.innerHTML = specialtyId
      ? '<option value="">— Chọn bác sĩ —</option>' + doctors.map((d) => `<option value="${d.id}">${Utils.escapeHTML(`${d.title} ${d.name}`)}</option>`).join('')
      : '<option value="">— Chọn chuyên khoa trước —</option>';
    select.value = selectedDoctorId;
    App.renderDoctorInfo(key);
    App.renderSlots(key);
  },

  /** Đổi danh sách thứ làm việc thành chữ: [1,3,5] -> "Thứ hai, Thứ tư, Thứ sáu" */
  workDaysText(days) {
    const names = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
    return days.map((d) => names[d]).join(', ');
  },

  /** HTML thẻ thông tin bác sĩ */
  doctorInfoHTML(doctor, feeKind) {
    const esc = Utils.escapeHTML;
    const specialty = SPECIALTY_INDEX[doctor.specialty];
    const feeLabel = feeKind === 'teleFee' ? 'Phí tư vấn' : 'Phí khám dịch vụ';
    return `
      <span class="avatar">${esc(Utils.initials(doctor.name))}</span>
      <div>
        <p class="doctor-info__name">${esc(`${doctor.title} ${doctor.name}`)}</p>
        <p class="doctor-info__meta">${esc(specialty.name)} · ${doctor.experience} năm kinh nghiệm</p>
        <p class="doctor-info__meta">Lịch làm việc: ${esc(App.workDaysText(doctor.workDays))}</p>
        <p class="doctor-info__meta">${feeLabel}: <strong>${Utils.formatCurrency(doctor[feeKind])}</strong></p>
      </div>`;
  },

  /** Hiện / ẩn thẻ thông tin bác sĩ đã chọn */
  renderDoctorInfo(key) {
    const cfg = App.slotForms[key];
    if (!cfg.info) return;
    const box = document.getElementById(cfg.info);
    const doctor = DOCTOR_INDEX[App.currentDoctorId(key)];
    box.hidden = !doctor;
    box.innerHTML = doctor ? App.doctorInfoHTML(doctor, cfg.feeKind) : '';
    if (key === 'booking') App.updateBookingPaymentNote();
    if (key === 'tele') App.updateTeleFeeNote();
  },

  /** Tìm ngày làm việc kế tiếp của bác sĩ kể từ một ngày cho trước */
  nextWorkingDate(doctor, fromISO) {
    let date = fromISO < Utils.todayISO() ? Utils.todayISO() : fromISO;
    for (let i = 0; i < 14; i += 1) {
      const weekday = new Date(`${date}T00:00:00`).getDay();
      if (doctor.workDays.includes(weekday)) return date;
      date = Utils.addDays(date, 1);
    }
    return null;
  },

  /** Vẽ lưới khung giờ: giờ đã kín / đã qua bị khóa, giờ trống bấm chọn được */
  async renderSlots(key) {
    const cfg = App.slotForms[key];
    const container = document.getElementById(cfg.slots);
    const doctor = DOCTOR_INDEX[App.currentDoctorId(key)];
    const date = document.getElementById(cfg.date).value;
    const esc = Utils.escapeHTML;
    App.state.selectedSlots[key] = null;

    // Chưa đủ thông tin để hiển thị giờ
    if (!doctor || !date) {
      container.innerHTML = '<p class="slot-picker__hint">Chọn bác sĩ và ngày để xem các khung giờ còn trống.</p>';
      return;
    }
    if (date < Utils.todayISO()) {
      container.innerHTML = '<p class="slot-picker__hint slot-picker__hint--warning">Ngày đã qua, vui lòng chọn ngày khác.</p>';
      return;
    }

    // Bác sĩ không làm việc ngày này -> gợi ý ngày làm việc gần nhất
    const weekday = new Date(`${date}T00:00:00`).getDay();
    if (!doctor.workDays.includes(weekday)) {
      const suggestion = App.nextWorkingDate(doctor, date);
      container.innerHTML = `
        <div class="slot-picker__hint slot-picker__hint--warning">
          ${esc(`${doctor.title} ${doctor.name}`)} không có lịch vào ${esc(Utils.weekdayName(date))}.
          ${suggestion ? `<button type="button" class="link-btn" data-suggest-date="${suggestion}">Chọn ngày gần nhất: ${esc(Utils.weekdayName(suggestion))}, ${Utils.formatDate(suggestion)}</button>` : ''}
        </div>`;
      return;
    }

    // Gọi API lấy các khung giờ đã kín (đánh số yêu cầu để bỏ qua kết quả cũ)
    const requestId = (App.state.slotRequestIds[key] || 0) + 1;
    App.state.slotRequestIds[key] = requestId;
    container.innerHTML = '<p class="slot-picker__hint">Đang tải khung giờ trống…</p>';
    let busy = [];
    try {
      busy = await Api.request('GET', `/api/doctors/${doctor.id}/busy?date=${date}`);
    } catch (error) {
      container.innerHTML = `<p class="slot-picker__hint slot-picker__hint--warning">${esc(error.message)}</p>`;
      return;
    }
    if (App.state.slotRequestIds[key] !== requestId) return;

    // Giờ hôm nay: khóa các khung còn dưới 30 phút
    const isToday = date === Utils.todayISO();
    const cutoff = Date.now() + 30 * 60 * 1000;
    const slotButton = (time) => {
      const tooLate = isToday && new Date(`${date}T${time}:00`).getTime() < cutoff;
      const taken = busy.includes(time);
      const label = taken ? 'đã kín' : tooLate ? 'đã qua' : 'còn trống';
      return `<button type="button" class="slot" data-time="${time}" aria-pressed="false" aria-label="${time} – ${label}" ${taken || tooLate ? 'disabled' : ''}>${time}</button>`;
    };
    const group = (label, times) => `
      <div class="slot-group">
        <p class="slot-group__label">${label}</p>
        <div class="slot-grid">${times.map(slotButton).join('')}</div>
      </div>`;

    container.innerHTML = group('Buổi sáng', TIME_SLOTS.morning)
      + group('Buổi chiều', TIME_SLOTS.afternoon)
      + '<div class="slot-legend"><span class="lg-free">Còn trống</span><span class="lg-busy">Đã kín / đã qua</span><span class="lg-picked">Đang chọn</span></div>';

    if (!container.querySelector('.slot:not(:disabled)')) {
      container.insertAdjacentHTML('afterbegin', '<p class="slot-picker__hint slot-picker__hint--warning">Ngày này đã hết khung giờ trống, vui lòng chọn ngày khác.</p>');
    }
  },

  /* -------------------------------------------------------------------
   * CHỨC NĂNG 1: ĐẶT KHÁM TẠI BỆNH VIỆN
   * ----------------------------------------------------------------- */
  bindBookingForm() {
    const form = document.getElementById('booking-form');
    // Đổi người khám / đối tượng khám -> cập nhật ghi chú thanh toán
    document.getElementById('booking-patient').addEventListener('change', () => App.updateBookingPaymentNote());
    form.querySelectorAll('input[name="booking-payment"]').forEach((radio) => {
      radio.addEventListener('change', () => App.updateBookingPaymentNote());
    });
    form.addEventListener('submit', (e) => App.submitBooking(e));
  },

  /** Ghi chú theo đối tượng khám: BHYT (cần thẻ) hoặc Dịch vụ (hiện phí) */
  updateBookingPaymentNote() {
    const note = document.getElementById('booking-payment-note');
    const payment = App.radioValue('booking-payment');
    const patient = Family.getById(document.getElementById('booking-patient').value);
    const doctor = DOCTOR_INDEX[document.getElementById('booking-doctor').value];
    note.classList.remove('note-box--warning');

    if (payment === 'BHYT') {
      if (patient?.bhyt) {
        note.textContent = `Mã thẻ BHYT: ${patient.bhyt}. Vui lòng mang thẻ BHYT hoặc CCCD gắn chip khi đến khám. Mức hưởng theo quy định BHYT (đúng tuyến / chuyển tuyến).`;
      } else {
        note.textContent = 'Người khám chưa có mã thẻ BHYT trong hồ sơ. Vui lòng cập nhật ở mục Gia đình hoặc mang thẻ khi đến khám.';
        note.classList.add('note-box--warning');
      }
    } else {
      note.textContent = doctor
        ? `Phí khám dịch vụ: ${Utils.formatCurrency(doctor.fee)} (thanh toán tại quầy hoặc qua ứng dụng).`
        : 'Phí khám dịch vụ sẽ hiển thị sau khi chọn bác sĩ.';
    }
  },

  /** Gửi đặt lịch khám tại viện */
  async submitBooking(event) {
    event.preventDefault();
    const form = event.target;
    UI.hideFormAlert(form);

    const patientId = document.getElementById('booking-patient').value;
    const specialty = document.getElementById('booking-specialty').value;
    const doctorId = document.getElementById('booking-doctor').value;
    const date = document.getElementById('booking-date').value;
    const time = App.state.selectedSlots.booking;
    const payment = App.radioValue('booking-payment');

    // Kiểm tra lần lượt từng bước
    const missing = !patientId ? 'Vui lòng chọn người đi khám'
      : !specialty ? 'Vui lòng chọn chuyên khoa'
        : !doctorId ? 'Vui lòng chọn bác sĩ'
          : !date ? 'Vui lòng chọn ngày khám'
            : !time ? 'Vui lòng chọn một khung giờ còn trống' : '';
    if (missing) {
      UI.showFormAlert(form, missing);
      return;
    }

    const doctor = DOCTOR_INDEX[doctorId];
    await App.createAppointment(form, {
      type: 'hospital',
      patientId,
      specialty,
      doctorId,
      date,
      time,
      payment,
      fee: payment === 'Dịch vụ' ? doctor.fee : 0,
      reason: document.getElementById('booking-reason').value.trim(),
      location: SPECIALTY_INDEX[specialty].room,
    }, () => {
      // Làm sạch form sau khi đặt (giữ người khám)
      form.reset();
      document.getElementById('booking-patient').value = patientId;
      App.fillDoctorOptions('booking', '');
      App.updateBookingPaymentNote();
    });
  },

  /** Gọi API tạo lịch hẹn, hiển thị phiếu hẹn khi thành công */
  async createAppointment(form, payload, onSuccess) {
    const submitButton = form.querySelector('[type=submit]') || document.querySelector(`[form="${form.id}"]`);
    UI.setLoading(submitButton, true);
    try {
      const appointment = await Api.request('POST', '/api/appointments', payload);
      App.state.appointments.push(appointment);
      if (onSuccess) onSuccess(appointment);
      App.showTicket(appointment);
      App.renderHome();
    } catch (error) {
      UI.showFormAlert(form, error.message);
      // Khung giờ vừa bị người khác đặt -> tải lại lưới giờ
      if (error.status === 409) {
        Object.keys(App.slotForms).forEach((key) => {
          if (document.getElementById(App.slotForms[key].slots).closest('form') === form) App.renderSlots(key);
        });
      }
    } finally {
      UI.setLoading(submitButton, false);
    }
  },

  /* -------------------------------------------------------------------
   * CHỨC NĂNG 2: HẸN LỊCH TÁI KHÁM
   * ----------------------------------------------------------------- */
  bindRevisit() {
    // Nút "Đặt lịch tái khám nhanh" trên từng thẻ lần khám cũ
    document.getElementById('revisit-list').addEventListener('click', (e) => {
      const button = e.target.closest('[data-revisit-id]');
      if (button) App.openQuickRevisit(button.dataset.revisitId);
    });
    document.getElementById('revisit-form').addEventListener('submit', (e) => App.submitRevisit(e));
  },

  /** Tìm lịch tái khám đang hiệu lực đã đặt cho 1 lần khám cũ */
  activeRevisitFor(historyId) {
    return App.state.appointments.find((a) => a.type === 'revisit' && a.historyId === historyId
      && a.status === 'booked' && !Utils.isPast(a.date, a.time));
  },

  /** Vẽ danh sách lần khám cũ & đơn thuốc */
  renderRevisit() {
    const container = document.getElementById('revisit-list');
    const esc = Utils.escapeHTML;
    const history = [...App.state.history].sort((a, b) => b.date.localeCompare(a.date));

    if (!history.length) {
      container.innerHTML = `<div class="empty-state">${Utils.icon('clipboard')}<p>Chưa có lần khám nào được ghi nhận.</p></div>`;
      return;
    }

    const sampleNote = history.some((h) => h.isSample)
      ? `<div class="alert alert--info">${Utils.icon('bell')}<span>Đây là dữ liệu mẫu minh họa. Khi kết nối hệ thống bệnh viện, lịch sử khám thật sẽ hiển thị tại đây.</span></div>`
      : '';

    container.innerHTML = sampleNote + history.map((item) => {
      const doctor = DOCTOR_INDEX[item.doctorId];
      const specialty = SPECIALTY_INDEX[item.specialty];
      const patient = Family.getById(item.patientId);
      const booked = App.activeRevisitFor(item.id);

      // Trạng thái hẹn tái khám
      let status = '<span class="tag tag--muted">Không có hẹn tái khám</span>';
      if (booked) {
        status = `<span class="tag tag--good">${Utils.icon('check')} Đã đặt tái khám: ${Utils.formatDate(booked.date)} lúc ${booked.time}</span>`;
      } else if (item.revisitDate) {
        const daysLeft = Math.round((new Date(`${item.revisitDate}T00:00:00`) - new Date(`${Utils.todayISO()}T00:00:00`)) / 86400000);
        status = daysLeft < 0
          ? `<span class="tag tag--danger">Quá hẹn tái khám ${Math.abs(daysLeft)} ngày (hẹn ${Utils.formatDate(item.revisitDate)})</span>`
          : `<span class="tag tag--warning">Hẹn tái khám: ${Utils.formatDate(item.revisitDate)} (còn ${daysLeft} ngày)</span>`;
      }

      const rxHTML = item.prescription.map((rx) => `
        <li>${Utils.icon('pill')}<div><strong>${esc(rx.drug)}</strong><small>${esc(rx.usage)} – ${rx.days} ngày</small></div></li>`).join('');

      return `
        <article class="history-card">
          <div class="history-card__head">
            <div>
              <h3 class="history-card__diagnosis">${esc(item.diagnosis)}</h3>
              <p class="history-card__sub">${Utils.formatDate(item.date)} · ${esc(specialty.name)} · ${esc(`${doctor.title} ${doctor.name}`)}</p>
              <p class="history-card__sub">Người khám: ${esc(patient ? patient.fullName : 'Không rõ')}</p>
            </div>
            ${item.isSample ? '<span class="tag tag--muted">Dữ liệu mẫu</span>' : ''}
          </div>
          <p><strong>Đơn thuốc:</strong></p>
          <ul class="rx-list">${rxHTML}</ul>
          ${item.advice ? `<p class="muted"><strong>Lời dặn:</strong> ${esc(item.advice)}</p>` : ''}
          <div class="history-card__footer">
            ${status}
            ${booked ? '' : `<button type="button" class="btn btn-primary" data-revisit-id="${esc(item.id)}">${Utils.icon('repeat')} Đặt lịch tái khám nhanh</button>`}
          </div>
        </article>`;
    }).join('');
  },

  /** Mở hộp thoại tái khám nhanh, điền sẵn bác sĩ & ngày hẹn */
  openQuickRevisit(historyId) {
    const item = App.state.history.find((h) => h.id === historyId);
    if (!item) return;
    const doctor = DOCTOR_INDEX[item.doctorId];
    const form = document.getElementById('revisit-form');
    form.reset();
    UI.hideFormAlert(form);

    document.getElementById('rv-history-id').value = item.id;
    App.revisitDoctorId = doctor.id;
    document.getElementById('rv-info').innerHTML = App.doctorInfoHTML(doctor, 'fee')
      .replace('</div>', `<p class="doctor-info__meta">Lần khám trước: ${Utils.formatDate(item.date)} – ${Utils.escapeHTML(item.diagnosis)}</p></div>`);

    // Ngày mặc định: ngày hẹn tái khám (nếu chưa qua) hoặc ngày làm việc gần nhất của bác sĩ
    const preferred = item.revisitDate && item.revisitDate >= Utils.todayISO() ? item.revisitDate : Utils.todayISO();
    document.getElementById('rv-date').value = App.nextWorkingDate(doctor, preferred) || '';
    App.renderSlots('revisit');
    UI.openModal('revisit-modal');
  },

  /** Gửi đặt tái khám */
  async submitRevisit(event) {
    event.preventDefault();
    const form = event.target;
    UI.hideFormAlert(form);
    const item = App.state.history.find((h) => h.id === document.getElementById('rv-history-id').value);
    const date = document.getElementById('rv-date').value;
    const time = App.state.selectedSlots.revisit;
    if (!date) { UI.showFormAlert(form, 'Vui lòng chọn ngày tái khám'); return; }
    if (!time) { UI.showFormAlert(form, 'Vui lòng chọn một khung giờ còn trống'); return; }

    const doctor = DOCTOR_INDEX[item.doctorId];
    const payment = App.radioValue('rv-payment');
    await App.createAppointment(form, {
      type: 'revisit',
      historyId: item.id,
      patientId: item.patientId,
      specialty: item.specialty,
      doctorId: item.doctorId,
      date,
      time,
      payment,
      fee: payment === 'Dịch vụ' ? doctor.fee : 0,
      previousDiagnosis: item.diagnosis,
      reason: document.getElementById('rv-note').value.trim(),
      location: SPECIALTY_INDEX[item.specialty].room,
    }, () => {
      UI.closeModal('revisit-modal');
      App.renderRevisit();
    });
  },

  /* -------------------------------------------------------------------
   * CHỨC NĂNG 3: TƯ VẤN TỪ XA (TELEHEALTH)
   * ----------------------------------------------------------------- */
  bindTeleForm() {
    const symptoms = document.getElementById('tele-symptoms');
    // Đếm số ký tự mô tả triệu chứng
    symptoms.addEventListener('input', () => {
      document.getElementById('tele-symptoms-count').textContent = symptoms.value.length;
    });
    document.getElementById('tele-form').addEventListener('submit', (e) => App.submitTele(e));

    // Nút Chat / Video trên thẻ bác sĩ ở trang chủ -> mở form tư vấn với bác sĩ đó
    document.getElementById('home-doctors').addEventListener('click', (e) => {
      const button = e.target.closest('[data-tele-doctor]');
      if (button) App.goTeleWith(button.dataset.teleDoctor, button.dataset.teleMode);
    });
  },

  /** Mở form tư vấn từ xa với bác sĩ & hình thức chọn sẵn */
  goTeleWith(doctorId, mode) {
    const doctor = DOCTOR_INDEX[doctorId];
    App.showView('tele');
    document.querySelector(`input[name="tele-mode"][value="${mode}"]`).checked = true;
    document.getElementById('tele-specialty').value = doctor.specialty;
    if (!document.getElementById('tele-date').value) {
      document.getElementById('tele-date').value = App.nextWorkingDate(doctor, Utils.todayISO()) || '';
    }
    App.fillDoctorOptions('tele', doctor.specialty, doctor.id);
  },

  /** Ghi chú phí tư vấn theo bác sĩ */
  updateTeleFeeNote() {
    const doctor = DOCTOR_INDEX[document.getElementById('tele-doctor').value];
    document.getElementById('tele-fee-note').textContent = doctor
      ? `Phí tư vấn: ${Utils.formatCurrency(doctor.teleFee)} / 15 phút. Đường dẫn vào phòng tư vấn sẽ hiển thị trong mục Lịch hẹn.`
      : 'Phí tư vấn sẽ hiển thị sau khi chọn bác sĩ.';
  },

  /** Gửi đặt lịch tư vấn từ xa */
  async submitTele(event) {
    event.preventDefault();
    const form = event.target;
    UI.hideFormAlert(form);

    const patientId = document.getElementById('tele-patient').value;
    const specialty = document.getElementById('tele-specialty').value;
    const doctorId = document.getElementById('tele-doctor').value;
    const date = document.getElementById('tele-date').value;
    const time = App.state.selectedSlots.tele;
    const symptoms = document.getElementById('tele-symptoms').value.trim();

    const missing = !patientId ? 'Vui lòng chọn người cần tư vấn'
      : !specialty ? 'Vui lòng chọn chuyên khoa'
        : !doctorId ? 'Vui lòng chọn bác sĩ'
          : !date ? 'Vui lòng chọn ngày tư vấn'
            : !time ? 'Vui lòng chọn một khung giờ còn trống'
              : symptoms.length < 10 ? 'Vui lòng mô tả triệu chứng ít nhất 10 ký tự để bác sĩ chuẩn bị trước' : '';
    if (missing) {
      UI.showFormAlert(form, missing);
      if (missing.startsWith('Vui lòng mô tả')) document.getElementById('tele-symptoms').focus();
      return;
    }

    const mode = App.radioValue('tele-mode');
    await App.createAppointment(form, {
      type: 'tele',
      mode,
      patientId,
      specialty,
      doctorId,
      date,
      time,
      symptoms,
      duration: document.getElementById('tele-duration').value,
      fee: DOCTOR_INDEX[doctorId].teleFee,
      location: mode === 'video' ? 'Gọi video trên ứng dụng' : 'Chat trực tuyến trên ứng dụng',
    }, () => {
      form.reset();
      document.getElementById('tele-patient').value = patientId;
      document.getElementById('tele-symptoms-count').textContent = '0';
      App.fillDoctorOptions('tele', '');
    });
  },

  /* -------------------------------------------------------------------
   * CHỨC NĂNG 4: KHÁM TẠI NHÀ & CHĂM SÓC TẠI NHÀ
   * ----------------------------------------------------------------- */
  bindHomeServiceForms() {
    // Tab chuyển Khám tại nhà / Chăm sóc tại nhà
    document.querySelectorAll('[data-home-tab]').forEach((tab) => {
      tab.addEventListener('click', () => App.switchHomeTab(tab.dataset.homeTab));
    });

    // Chọn "Địa chỉ khác" -> hiện ô nhập địa chỉ
    [['hv-address-type', 'hv-other-address'], ['hc-address-type', 'hc-other-address']].forEach(([radioName, textareaId]) => {
      document.querySelectorAll(`input[name="${radioName}"]`).forEach((radio) => {
        radio.addEventListener('change', () => {
          const textarea = document.getElementById(textareaId);
          textarea.hidden = App.radioValue(radioName) !== 'other';
          if (!textarea.hidden) textarea.focus();
        });
      });
    });

    // Tính lại tổng tiền khi đổi dịch vụ / số buổi
    document.getElementById('hv-services').addEventListener('change', () => App.updateHomeVisitTotal());
    document.getElementById('hc-service').addEventListener('change', () => App.updateHomeCareInfo());
    document.getElementById('hc-sessions').addEventListener('input', () => App.updateHomeCareInfo());

    document.getElementById('homevisit-form').addEventListener('submit', (e) => App.submitHomeVisit(e));
    document.getElementById('homecare-form').addEventListener('submit', (e) => App.submitHomeCare(e));
  },

  /** Chuyển tab trong trang dịch vụ tại nhà */
  switchHomeTab(tabName) {
    document.querySelectorAll('[data-home-tab]').forEach((tab) => {
      tab.classList.toggle('is-active', tab.dataset.homeTab === tabName);
    });
    document.querySelectorAll('[data-home-panel]').forEach((panel) => {
      panel.classList.toggle('is-active', panel.dataset.homePanel === tabName);
    });
  },

  /** Làm mới trang dịch vụ tại nhà: địa chỉ đã đăng ký, tổng tiền */
  renderHomeService() {
    document.querySelectorAll('[data-registered-address]').forEach((el) => {
      el.textContent = Auth.currentUser.address;
    });
    App.updateHomeVisitTotal();
    App.updateHomeCareInfo();
  },

  /** Tổng tiền khám tại nhà = phí cơ bản + dịch vụ cộng thêm */
  updateHomeVisitTotal() {
    const total = HOME_VISIT_BASE_FEE + [...document.querySelectorAll('input[name="hv-service"]:checked')]
      .reduce((sum, input) => sum + HOME_VISIT_SERVICES.find((s) => s.id === input.value).price, 0);
    document.getElementById('hv-total').textContent = Utils.formatCurrency(total);
    return total;
  },

  /** Mô tả dịch vụ chăm sóc, ô xác nhận chỉ định, tổng tiền */
  updateHomeCareInfo() {
    const service = HOME_CARE_SERVICES.find((s) => s.id === document.getElementById('hc-service').value);
    const sessions = Math.max(1, Number(document.getElementById('hc-sessions').value) || 1);
    document.getElementById('hc-service-desc').textContent = service ? service.desc : '';
    document.getElementById('hc-prescription-group').hidden = !service?.requiresPrescription;
    const total = service ? service.price * sessions : 0;
    document.getElementById('hc-total').textContent = Utils.formatCurrency(total);
    return total;
  },

  /** Lấy địa chỉ thực hiện dịch vụ (đã đăng ký hoặc địa chỉ khác); trả về '' nếu không hợp lệ */
  pickAddress(radioName, textareaId) {
    if (App.radioValue(radioName) === 'registered') return Auth.currentUser.address;
    return document.getElementById(textareaId).value.trim();
  },

  /** Kiểm tra khung giờ tại nhà còn kịp không (phải đặt trước giờ bắt đầu ít nhất 1 tiếng) */
  homeWindowError(date, windowId) {
    if (date !== Utils.todayISO()) return '';
    const timeWindow = HOME_TIME_WINDOWS.find((w) => w.id === windowId);
    const start = new Date(`${date}T${timeWindow.start}:00`).getTime();
    return start - Date.now() < 60 * 60 * 1000 ? 'Khung giờ này hôm nay không còn kịp, vui lòng chọn khung giờ hoặc ngày khác' : '';
  },

  /** Gửi đặt khám tại nhà */
  async submitHomeVisit(event) {
    event.preventDefault();
    const form = event.target;
    UI.hideFormAlert(form);

    const patientId = document.getElementById('hv-patient').value;
    const address = App.pickAddress('hv-address-type', 'hv-other-address');
    const date = document.getElementById('hv-date').value;
    const windowId = document.getElementById('hv-window').value;

    const missing = !patientId ? 'Vui lòng chọn người được khám'
      : Auth.validateAddress(address) ? Auth.validateAddress(address)
        : !date ? 'Vui lòng chọn ngày khám'
          : !windowId ? 'Vui lòng chọn khung giờ'
            : App.homeWindowError(date, windowId);
    if (missing) {
      UI.showFormAlert(form, missing);
      return;
    }

    const serviceIds = [...document.querySelectorAll('input[name="hv-service"]:checked')].map((i) => i.value);
    await App.createAppointment(form, {
      type: 'homevisit',
      patientId,
      date,
      window: windowId,
      address,
      services: serviceIds,
      serviceNames: serviceIds.map((id) => HOME_VISIT_SERVICES.find((s) => s.id === id).name),
      note: document.getElementById('hv-note').value.trim(),
      fee: App.updateHomeVisitTotal(),
      location: address,
    }, () => {
      form.reset();
      document.getElementById('hv-patient').value = patientId;
      document.getElementById('hv-other-address').hidden = true;
      App.updateHomeVisitTotal();
    });
  },

  /** Gửi đặt chăm sóc tại nhà */
  async submitHomeCare(event) {
    event.preventDefault();
    const form = event.target;
    UI.hideFormAlert(form);

    const patientId = document.getElementById('hc-patient').value;
    const service = HOME_CARE_SERVICES.find((s) => s.id === document.getElementById('hc-service').value);
    const sessions = Number(document.getElementById('hc-sessions').value);
    const address = App.pickAddress('hc-address-type', 'hc-other-address');
    const date = document.getElementById('hc-date').value;
    const windowId = document.getElementById('hc-window').value;

    const missing = !patientId ? 'Vui lòng chọn người được chăm sóc'
      : !service ? 'Vui lòng chọn dịch vụ'
        : service.requiresPrescription && !document.getElementById('hc-prescription').checked
          ? 'Dịch vụ này cần có chỉ định của bác sĩ – vui lòng xác nhận đã có đơn / chỉ định'
          : !Number.isInteger(sessions) || sessions < 1 || sessions > 30 ? 'Số buổi từ 1 đến 30'
            : !date ? 'Vui lòng chọn ngày bắt đầu'
              : !windowId ? 'Vui lòng chọn khung giờ'
                : Auth.validateAddress(address) ? Auth.validateAddress(address)
                  : App.homeWindowError(date, windowId);
    if (missing) {
      UI.showFormAlert(form, missing);
      return;
    }

    await App.createAppointment(form, {
      type: 'homecare',
      patientId,
      serviceId: service.id,
      serviceName: service.name,
      sessions,
      date,
      window: windowId,
      address,
      note: document.getElementById('hc-note').value.trim(),
      fee: service.price * sessions,
      location: address,
    }, () => {
      form.reset();
      document.getElementById('hc-patient').value = patientId;
      document.getElementById('hc-other-address').hidden = true;
      App.updateHomeCareInfo();
    });
  },

  /* -------------------------------------------------------------------
   * PHIẾU HẸN & DANH SÁCH LỊCH HẸN
   * ----------------------------------------------------------------- */

  /** Giờ bắt đầu của lịch hẹn (giờ cụ thể hoặc đầu khung giờ tại nhà) */
  appointmentTime(appt) {
    return appt.time || HOME_TIME_WINDOWS.find((w) => w.id === appt.window)?.start || '00:00';
  },

  /** Mô tả lịch hẹn thành tiêu đề + các dòng thông tin (dùng cho thẻ và phiếu) */
  describeAppointment(appt) {
    const type = APPOINTMENT_TYPES[appt.type];
    const doctor = DOCTOR_INDEX[appt.doctorId];
    const specialty = SPECIALTY_INDEX[appt.specialty];
    const timeWindow = HOME_TIME_WINDOWS.find((w) => w.id === appt.window);

    let title = type.label;
    if (specialty) title += ` – ${specialty.name}`;
    if (appt.type === 'homecare') title = `${type.label} – ${appt.serviceName}`;
    if (appt.type === 'tele') title = `${appt.mode === 'video' ? 'Gọi video' : 'Chat'} với bác sĩ – ${specialty.name}`;

    const when = `${Utils.weekdayName(appt.date)}, ${Utils.formatDate(appt.date)} – ${appt.time || timeWindow?.label || ''}`;
    const rows = [
      ['Người khám', appt.patientName],
      doctor ? ['Bác sĩ', `${doctor.title} ${doctor.name}`] : null,
      ['Thời gian', when],
      ['Địa điểm', appt.type === 'hospital' || appt.type === 'revisit' ? `${HOSPITAL_INFO.name} – ${appt.location}` : appt.location],
      appt.payment ? ['Đối tượng', appt.payment === 'BHYT' ? 'Bảo hiểm y tế' : 'Khám dịch vụ'] : null,
      appt.type === 'homevisit' ? ['Dịch vụ', appt.serviceNames.join('; ')] : null,
      appt.type === 'homecare' ? ['Số buổi', `${appt.sessions} buổi`] : null,
      ['Chi phí', appt.fee ? Utils.formatCurrency(appt.fee) : 'Theo quy định BHYT'],
    ].filter(Boolean);
    return { type, title, when, rows };
  },

  /** Hiển thị hộp thoại phiếu hẹn thành công */
  showTicket(appt) {
    const esc = Utils.escapeHTML;
    const { title, rows } = App.describeAppointment(appt);
    const reminders = {
      hospital: 'Vui lòng đến trước giờ hẹn 15 phút, mang theo CCCD và thẻ BHYT.',
      revisit: 'Mang theo đơn thuốc cũ và kết quả xét nghiệm (nếu có).',
      tele: 'Bác sĩ sẽ gọi cho bạn qua ứng dụng đúng giờ hẹn. Hãy chuẩn bị nơi yên tĩnh, đủ ánh sáng.',
      homevisit: 'Tổng đài sẽ gọi xác nhận trước khi bác sĩ đến 30 phút.',
      homecare: 'Điều dưỡng sẽ gọi xác nhận trước khi đến. Chuẩn bị sẵn đơn / chỉ định của bác sĩ (nếu có).',
    };
    document.getElementById('success-content').innerHTML = `
      <p class="ticket__code">${esc(appt.code)}</p>
      <p style="text-align:center;font-weight:700;margin-bottom:8px">${esc(title)}</p>
      ${rows.map(([label, value]) => `<div class="ticket__row"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`).join('')}
      <p class="note-box">${esc(reminders[appt.type])}</p>`;
    UI.openModal('success-modal');
  },

  /** Lịch hẹn còn hiệu lực và chưa diễn ra */
  isUpcoming(appt) {
    return appt.status === 'booked' && !Utils.isPast(appt.date, App.appointmentTime(appt));
  },

  /** HTML 1 thẻ lịch hẹn (compact = bản rút gọn cho trang chủ) */
  appointmentCardHTML(appt, compact = false) {
    const esc = Utils.escapeHTML;
    const { type, title, rows } = App.describeAppointment(appt);
    const upcoming = App.isUpcoming(appt);
    const statusTag = appt.status === 'cancelled'
      ? '<span class="tag tag--danger">Đã hủy</span>'
      : appt.status === 'completed' ? '<span class="tag tag--info">Đã khám</span>'
        : upcoming ? '<span class="tag tag--good">Sắp tới</span>' : '<span class="tag tag--muted">Đã qua</span>';

    // Lịch đã được bác sĩ ghi kết quả: hiện chẩn đoán + nút xem đơn thuốc
    const resultHTML = appt.status === 'completed' && !compact
      ? `<div class="appt-card__result">
          <p><strong>Chẩn đoán:</strong> ${esc(appt.diagnosis)}</p>
          <p class="muted">${appt.prescription && appt.prescription.length ? `Đơn thuốc ${appt.prescription.length} loại` : 'Không kê đơn thuốc'}${appt.revisitDate ? ` · Hẹn tái khám ${Utils.formatDate(appt.revisitDate)}` : ''}</p>
          <button type="button" class="btn btn-soft btn-sm" data-go="revisit">${Utils.icon('pill')} Xem đơn thuốc & đặt tái khám</button>
        </div>`
      : '';
    const pick = (label) => rows.find((r) => r[0] === label)?.[1];

    const actions = !compact && upcoming
      ? `<div class="appt-card__actions">
          ${appt.type === 'tele' ? `<button type="button" class="btn btn-primary btn-sm" data-appt-join="${esc(appt.id)}">${Utils.icon(appt.mode === 'video' ? 'video' : 'message')} Vào phòng tư vấn</button>` : ''}
          <button type="button" class="btn btn-outline-danger btn-sm" data-appt-cancel="${esc(appt.id)}">${Utils.icon('x')} Hủy lịch</button>
        </div>`
      : '';

    return `
      <article class="appt-card">
        <span class="appt-card__icon tone-${type.tone}">${Utils.icon(type.icon)}</span>
        <div class="appt-card__body">
          <div class="appt-card__top">
            <h3 class="appt-card__title">${esc(title)}</h3>
            ${statusTag}
          </div>
          <span class="appt-card__time">${Utils.icon('clock')} ${esc(pick('Thời gian'))}</span>
          <div class="appt-card__meta">
            <span>${Utils.icon('user')} ${esc(appt.patientName)}</span>
            ${pick('Bác sĩ') ? `<span>${Utils.icon('stethoscope')} ${esc(pick('Bác sĩ'))}</span>` : ''}
            ${compact ? '' : `<span>${Utils.icon('map-pin')} ${esc(pick('Địa điểm'))}</span>`}
            <span>Mã: <strong>${esc(appt.code)}</strong></span>
          </div>
          ${resultHTML}
          ${actions}
        </div>
      </article>`;
  },

  /** Gắn sự kiện cho trang Lịch hẹn */
  bindAppointments() {
    document.querySelectorAll('[data-appt-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        App.state.apptFilter = btn.dataset.apptFilter;
        App.renderAppointments();
      });
    });
    document.getElementById('appointments-list').addEventListener('click', (e) => {
      const cancel = e.target.closest('[data-appt-cancel]');
      if (cancel) App.cancelAppointment(cancel.dataset.apptCancel);
      if (e.target.closest('[data-appt-join]')) {
        UI.toast('Phòng tư vấn sẽ mở trước giờ hẹn 5 phút. Bác sĩ sẽ chủ động gọi cho bạn qua ứng dụng.', 'info');
      }
    });
  },

  /** Vẽ danh sách lịch hẹn theo bộ lọc */
  renderAppointments() {
    const filter = App.state.apptFilter;
    document.querySelectorAll('[data-appt-filter]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.apptFilter === filter);
    });

    const sortKey = (a) => `${a.date}T${App.appointmentTime(a)}`;
    let list = App.state.appointments;
    if (filter === 'upcoming') list = list.filter(App.isUpcoming).sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
    if (filter === 'past') list = list.filter((a) => a.status === 'completed' || (a.status === 'booked' && !App.isUpcoming(a))).sort((a, b) => sortKey(b).localeCompare(sortKey(a)));
    if (filter === 'cancelled') list = list.filter((a) => a.status === 'cancelled').sort((a, b) => sortKey(b).localeCompare(sortKey(a)));

    const emptyText = { upcoming: 'Bạn chưa có lịch hẹn sắp tới.', past: 'Chưa có lịch hẹn nào đã qua.', cancelled: 'Không có lịch hẹn nào bị hủy.' };
    document.getElementById('appointments-list').innerHTML = list.length
      ? list.map((a) => App.appointmentCardHTML(a)).join('')
      : `<div class="empty-state">${Utils.icon('calendar')}<p>${emptyText[filter]}</p>
          <button type="button" class="btn btn-primary" data-go="booking">Đặt lịch khám ngay</button></div>`;
  },

  /** Hủy lịch hẹn (có xác nhận) */
  async cancelAppointment(appointmentId) {
    const appt = App.state.appointments.find((a) => a.id === appointmentId);
    if (!appt) return;
    const agreed = await UI.confirm(`Hủy lịch hẹn ${appt.code} của ${appt.patientName} vào ${Utils.formatDate(appt.date)}?`, 'Hủy lịch');
    if (!agreed) return;
    try {
      const updated = await Api.request('PATCH', `/api/appointments/${appointmentId}/cancel`);
      App.state.appointments = App.state.appointments.map((a) => (a.id === appointmentId ? updated : a));
      App.renderAppointments();
      App.renderHome();
      UI.toast('Đã hủy lịch hẹn', 'success');
    } catch (error) {
      UI.toast(error.message, 'error');
    }
  },

  /* -------------------------------------------------------------------
   * TRANG CHỦ
   * ----------------------------------------------------------------- */
  renderHome() {
    const user = Auth.currentUser;
    if (!user) return;
    const esc = Utils.escapeHTML;

    // Lời chào, ảnh đại diện, mã BHYT
    document.getElementById('home-user-name').textContent = user.fullName;
    document.getElementById('home-avatar').textContent = Utils.initials(user.fullName);
    document.getElementById('home-bhyt').textContent = user.bhyt;

    // Chuông: số lịch hẹn sắp tới
    const upcoming = App.state.appointments.filter(App.isUpcoming)
      .sort((a, b) => `${a.date}${App.appointmentTime(a)}`.localeCompare(`${b.date}${App.appointmentTime(b)}`));
    const badge = document.getElementById('bell-badge');
    badge.hidden = upcoming.length === 0;
    badge.textContent = upcoming.length > 9 ? '9+' : String(upcoming.length);

    // 3 lịch hẹn gần nhất
    document.getElementById('home-upcoming').innerHTML = upcoming.length
      ? upcoming.slice(0, 3).map((a) => App.appointmentCardHTML(a, true)).join('')
      : `<div class="empty-state">${Utils.icon('calendar-check')}<p>Chưa có lịch hẹn sắp tới.</p>
          <button type="button" class="btn btn-primary" data-go="booking">Đặt khám ngay</button></div>`;

    // Thẻ bác sĩ nổi bật
    document.getElementById('home-doctors').innerHTML = DOCTORS.filter((d) => d.featured).map((doctor) => `
      <article class="doctor-card">
        <span class="doctor-card__badge">Trực tuyến</span>
        <span class="avatar">${esc(Utils.initials(doctor.name))}</span>
        <div>
          <p class="doctor-card__title">${esc(doctor.title)}</p>
          <p class="doctor-card__name">${esc(doctor.name)}</p>
          <p class="doctor-card__spec">${esc(SPECIALTY_INDEX[doctor.specialty].name)}</p>
          <div class="doctor-card__actions">
            <button type="button" class="round-btn" data-tele-doctor="${doctor.id}" data-tele-mode="chat" aria-label="Chat với ${esc(doctor.name)}">${Utils.icon('message')}</button>
            <button type="button" class="round-btn" data-tele-doctor="${doctor.id}" data-tele-mode="video" aria-label="Gọi video với ${esc(doctor.name)}">${Utils.icon('video')}</button>
          </div>
        </div>
      </article>`).join('');

    App.renderHomeFamily();
  },

  /** Dải thành viên gia đình trên trang chủ */
  renderHomeFamily() {
    const container = document.getElementById('home-family');
    if (!container) return;
    const esc = Utils.escapeHTML;
    container.innerHTML = Family.members.map((member) => {
      const info = Family.describe(member);
      return `
        <button type="button" class="family-chip" data-go="family">
          <span class="avatar avatar--${info.group.key}">${esc(Utils.initials(member.fullName))}</span>
          <span>${esc(member.fullName.split(' ').slice(-1)[0])}</span>
          <small>${esc(member.relation)}</small>
        </button>`;
    }).join('') + `
      <button type="button" class="family-chip family-chip--add" data-add-member>
        <span class="avatar">${Utils.icon('plus')}</span>
        <span>Thêm</span>
        <small>thành viên</small>
      </button>`;
  },

  /* -------------------------------------------------------------------
   * TRANG CÁ NHÂN
   * ----------------------------------------------------------------- */
  bindProfile() {
    document.getElementById('pf-phone').addEventListener('input', (e) => {
      e.target.value = e.target.value.replace(/\D/g, '');
    });
    document.getElementById('profile-form').addEventListener('submit', (e) => App.submitProfile(e));
    document.getElementById('logout-btn').addEventListener('click', () => App.logout());
  },

  /** Hiển thị thông tin tài khoản */
  renderProfile() {
    const user = Auth.currentUser;
    const esc = Utils.escapeHTML;
    const items = [
      ['Tên tài khoản', user.username],
      ['Email', user.email],
      ['Ngày sinh', `${Utils.formatDate(user.dob)} (${Utils.describeAge(user.dob)})`],
      ['Số CCCD', Utils.maskMiddle(user.cccd)],
      ['Mã thẻ BHYT', user.bhyt],
      ['Số điện thoại', user.phone],
      ['Địa chỉ', user.address],
    ];
    document.getElementById('profile-card').innerHTML = `
      <div class="profile-card__head">
        <span class="avatar avatar--lg">${esc(Utils.initials(user.fullName))}</span>
        <div>
          <h2>${esc(user.fullName)}</h2>
          <p class="muted">Thành viên từ ${Utils.formatDate(user.createdAt.slice(0, 10))}</p>
        </div>
      </div>
      <dl class="info-list">
        ${items.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}
      </dl>`;
    document.getElementById('pf-phone').value = user.phone;
    document.getElementById('pf-address').value = user.address;
  },

  /** Lưu số điện thoại & địa chỉ mới */
  async submitProfile(event) {
    event.preventDefault();
    const form = event.target;
    UI.hideFormAlert(form);
    const phone = document.getElementById('pf-phone').value;
    const address = document.getElementById('pf-address').value.trim();
    const phoneError = Auth.validatePhone(phone);
    const addressError = Auth.validateAddress(address);
    Auth.setFieldError('pf-phone', phoneError);
    Auth.setFieldError('pf-address', addressError);
    if (phoneError || addressError) return;

    const button = form.querySelector('[type=submit]');
    UI.setLoading(button, true);
    try {
      const { user } = await Api.request('PUT', '/api/users/me', { phone, address });
      Auth.currentUser = user;
      App.renderProfile();
      UI.toast('Đã cập nhật thông tin liên hệ', 'success');
    } catch (error) {
      UI.showFormAlert(form, error.message);
    } finally {
      UI.setLoading(button, false);
    }
  },
};

/* =====================================================================
 * KHỞI ĐỘNG ỨNG DỤNG KHI TRANG ĐÃ TẢI XONG
 * ===================================================================== */
document.addEventListener('DOMContentLoaded', () => App.init());
