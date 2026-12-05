/* =====================================================================
 * FILE: js/doctor.js
 * MỤC ĐÍCH: GIAO DIỆN DÀNH CHO BÁC SĨ (hiện khi đăng nhập bằng tài khoản có role = 'doctor').
 *   1. Lịch khám: thống kê nhanh, lọc Chờ khám / Hôm nay / Đã khám / Đã hủy.
 *   2. Hồ sơ người bệnh: tuổi, BMI, bệnh nền, dị ứng – lưu ý đặc biệt, liên hệ, lịch sử khám.
 *   3. Ghi kết quả khám: chẩn đoán, kê đơn (tự cảnh báo thuốc xung đột với dị ứng / bệnh nền),
 *      lời dặn, hẹn tái khám. Kết quả hiện ngay ở mục "Hẹn tái khám" của bệnh nhân.
 *   4. Danh sách bệnh nhân (có tìm kiếm) và thông tin cá nhân bác sĩ.
 * PHỤ THUỘC: data.js (Api, Utils, DOCTOR_INDEX...), auth.js (Auth), family.js (Family.describe),
 *            emergency.js (Emergency.collectTags), app.js (UI, App.workDaysText) – gọi lúc chạy.
 * ===================================================================== */
'use strict';

/** Một số thuốc thông dụng – gợi ý khi bác sĩ gõ tên thuốc (vẫn gõ tự do được) */
const COMMON_DRUGS = [
  'Paracetamol 500mg', 'Ibuprofen 400mg', 'Amoxicillin 500mg', 'Augmentin 625mg', 'Azithromycin 500mg',
  'Cefuroxim 500mg', 'Salbutamol (xịt) 100mcg', 'Budesonid (xịt) 200mcg', 'Montelukast 4mg (gói)',
  'Loratadin 10mg', 'Cetirizin 10mg', 'Omeprazol 20mg', 'Domperidon 10mg', 'Oresol (gói)',
  'Amlodipin 5mg', 'Losartan 50mg', 'Bisoprolol 2,5mg', 'Atorvastatin 20mg', 'Metformin 500mg',
  'Aspirin 81mg', 'Clopidogrel 75mg', 'Vitamin D3 1000IU', 'Kem Hydrocortison 1%', 'Nước muối sinh lý 0,9%',
];

/**
 * Quy tắc cảnh báo thuốc theo hồ sơ người bệnh.
 * - when(ctx): điều kiện áp dụng (ctx.tags = nhãn bệnh nền; ctx.allergens = các chất dị ứng đã khai báo, không dấu)
 * - drugs: từ khóa tên thuốc (không dấu, chữ thường)
 * Đây là công cụ HỖ TRỢ nhắc nhở, không thay thế đánh giá chuyên môn của bác sĩ.
 */
const DRUG_ALERT_RULES = [
  {
    when: (ctx) => ctx.allergens.some((a) => a.includes('penicillin') || a.includes('beta lactam') || a.includes('beta-lactam')),
    drugs: ['penicillin', 'amoxicillin', 'amoxicilin', 'ampicillin', 'augmentin', 'cloxacillin', 'oxacillin', 'piperacillin'],
    message: 'Người bệnh DỊ ỨNG PENICILLIN – thuốc thuộc nhóm penicillin, nguy cơ sốc phản vệ.',
  },
  {
    when: (ctx) => ctx.tags.includes('g6pd'),
    drugs: ['aspirin', 'sulfamethoxazol', 'cotrimoxazol', 'co-trimoxazol', 'bactrim', 'primaquin', 'nitrofurantoin', 'chloroquin', 'dapson', 'xanh methylen', 'methylene blue'],
    message: 'Thiếu men G6PD – thuốc có thể gây tan máu cấp.',
  },
  {
    when: (ctx) => ctx.tags.includes('anticoagulant'),
    drugs: ['aspirin', 'ibuprofen', 'diclofenac', 'meloxicam', 'naproxen', 'piroxicam', 'celecoxib', 'ketorolac'],
    message: 'Đang dùng thuốc chống đông – NSAID / aspirin làm tăng nguy cơ xuất huyết.',
  },
  {
    when: (ctx) => ctx.tags.includes('asthma') || ctx.tags.includes('copd'),
    drugs: ['propranolol', 'atenolol', 'bisoprolol', 'metoprolol', 'carvedilol', 'nadolol'],
    message: 'Người bệnh hen / COPD – thuốc chẹn beta có thể gây co thắt phế quản.',
  },
  {
    when: (ctx) => ctx.tags.includes('pregnancy'),
    drugs: ['ibuprofen', 'diclofenac', 'isotretinoin', 'warfarin', 'misoprostol', 'tetracyclin', 'doxycyclin', 'captopril', 'enalapril', 'losartan', 'atorvastatin'],
    message: 'Phụ nữ mang thai – thuốc chống chỉ định hoặc cần cân nhắc kỹ trong thai kỳ.',
  },
  {
    when: (ctx) => ctx.age !== null && ctx.age < 16,
    drugs: ['aspirin'],
    message: 'Trẻ dưới 16 tuổi – aspirin có nguy cơ gây hội chứng Reye.',
  },
];

const Doctor = {
  /** Tài khoản bác sĩ đang đăng nhập và thông tin hành nghề (từ DOCTORS) */
  user: null,
  doctor: null,
  /** Lịch hẹn của bác sĩ (kèm hồ sơ người bệnh) do máy chủ trả về */
  appointments: [],
  filter: 'waiting',

  /* -------------------------------------------------------------------
   * KHỞI TẠO – gắn sự kiện 1 lần khi trang tải (gọi từ App.init)
   * ----------------------------------------------------------------- */
  init() {
    // Điều hướng giữa các trang con của bác sĩ
    document.querySelectorAll('[data-doctor-go]').forEach((button) => {
      button.addEventListener('click', () => Doctor.showView(button.dataset.doctorGo));
    });

    // Bộ lọc lịch khám (cả 3 ô thống kê lẫn thanh phân đoạn)
    document.querySelectorAll('[data-dr-filter]').forEach((button) => {
      button.addEventListener('click', () => {
        Doctor.filter = button.dataset.drFilter;
        Doctor.renderAppointments();
      });
    });

    document.getElementById('dr-refresh').addEventListener('click', async () => {
      await Doctor.load();
      UI.toast('Đã cập nhật lịch khám mới nhất', 'success');
    });

    // Các nút trên thẻ lịch khám và thẻ bệnh nhân (ủy quyền sự kiện)
    const handleCardClick = (e) => {
      const record = e.target.closest('[data-dr-record]');
      const examine = e.target.closest('[data-dr-examine]');
      const call = e.target.closest('[data-dr-call]');
      if (record) Doctor.openRecord(record.dataset.drRecord);
      if (examine) Doctor.openResult(examine.dataset.drExamine);
      if (call) Doctor.startTele(call.dataset.drCall);
    };
    document.getElementById('dr-appointments').addEventListener('click', handleCardClick);
    document.getElementById('dr-patients').addEventListener('click', handleCardClick);
    document.getElementById('dr-patient-search').addEventListener('input', () => Doctor.renderPatients());

    // Từ hồ sơ người bệnh chuyển sang ghi kết quả khám
    document.getElementById('dr-record-examine').addEventListener('click', (e) => {
      const appointmentId = e.currentTarget.dataset.appointmentId;
      UI.closeModal('dr-record-modal');
      Doctor.openResult(appointmentId);
    });

    // Form kết quả khám
    document.getElementById('dr-rx-add').addEventListener('click', () => {
      Doctor.addRxRow();
      const rows = document.querySelectorAll('#dr-rx-rows .rx-row');
      rows[rows.length - 1].querySelector('.rx-drug').focus();
    });
    document.getElementById('dr-rx-rows').addEventListener('click', (e) => {
      const remove = e.target.closest('[data-rx-remove]');
      if (!remove) return;
      remove.closest('.rx-row').remove();
      if (!document.querySelector('#dr-rx-rows .rx-row')) Doctor.addRxRow();
      Doctor.renumberRx();
      Doctor.renderRxWarnings();
    });
    document.getElementById('dr-rx-rows').addEventListener('input', () => Doctor.renderRxWarnings());
    document.querySelectorAll('[data-revisit-days]').forEach((chip) => {
      chip.addEventListener('click', () => Doctor.setRevisitDays(Number(chip.dataset.revisitDays)));
    });
    document.getElementById('dr-revisit-date').addEventListener('input', () => {
      document.querySelectorAll('[data-revisit-days]').forEach((c) => c.classList.remove('is-active'));
      Auth.setFieldError('dr-revisit-date', '');
    });
    document.getElementById('dr-diagnosis').addEventListener('input', () => Auth.setFieldError('dr-diagnosis', ''));
    document.getElementById('dr-result-form').addEventListener('submit', (e) => Doctor.submitResult(e));

    document.getElementById('dr-logout-btn').addEventListener('click', () => Doctor.logout());

    // Danh sách gợi ý tên thuốc cho ô nhập
    const datalist = document.createElement('datalist');
    datalist.id = 'dr-drug-list';
    datalist.innerHTML = COMMON_DRUGS.map((d) => `<option value="${Utils.escapeHTML(d)}"></option>`).join('');
    document.body.appendChild(datalist);
  },

  /* -------------------------------------------------------------------
   * VÀO / RA GIAO DIỆN BÁC SĨ
   * ----------------------------------------------------------------- */
  /** Được gọi từ App.onLogin khi tài khoản là bác sĩ */
  async start(user) {
    Doctor.user = user;
    Doctor.doctor = DOCTOR_INDEX[user.doctorId];
    Doctor.filter = 'waiting';

    document.getElementById('auth-screen').hidden = true;
    document.getElementById('app-screen').hidden = true;
    document.getElementById('emergency-fab').hidden = true;
    document.getElementById('doctor-screen').hidden = false;

    Doctor.renderHeader();
    await Doctor.load();
    Doctor.showView('schedule');
    UI.toast(`Chào bác sĩ ${Doctor.doctor.name}, chúc một ngày làm việc hiệu quả!`, 'success');
  },

  /** Tải lại toàn bộ lịch hẹn của bác sĩ từ máy chủ */
  async load() {
    try {
      Doctor.appointments = await Api.request('GET', '/api/doctor/appointments');
    } catch (error) {
      UI.toast(`Không tải được lịch khám: ${error.message}`, 'error');
    }
    Doctor.renderStats();
    Doctor.renderAppointments();
    Doctor.renderPatients();
  },

  async logout() {
    const agreed = await UI.confirm('Bạn có chắc muốn đăng xuất khỏi tài khoản bác sĩ?', 'Đăng xuất');
    if (!agreed) return;
    await Auth.logout();
    UI.closeAllModals();
    Doctor.user = null;
    Doctor.doctor = null;
    Doctor.appointments = [];
    document.getElementById('dr-patient-search').value = '';
    document.getElementById('doctor-screen').hidden = true;
    document.getElementById('auth-screen').hidden = false;
  },

  /** Hiển thị 1 trang con của bác sĩ */
  showView(name) {
    document.querySelectorAll('#doctor-screen [data-doctor-view]').forEach((view) => {
      view.classList.toggle('is-active', view.dataset.doctorView === name);
    });
    document.querySelectorAll('#doctor-screen [data-doctor-go]').forEach((item) => {
      item.classList.toggle('is-active', item.dataset.doctorGo === name);
    });
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (name === 'profile') Doctor.renderProfile();
  },

  /* -------------------------------------------------------------------
   * TIỆN ÍCH VỀ NGƯỜI BỆNH & LỊCH HẸN
   * ----------------------------------------------------------------- */
  /** Khóa sắp xếp theo thời gian hẹn */
  sortKey(appt) {
    return `${appt.date}T${appt.time || '00:00'}`;
  },

  /** Lịch còn chờ khám nhưng đã quá giờ hẹn */
  isOverdue(appt) {
    return appt.status === 'booked' && Utils.isPast(appt.date, appt.time);
  },

  /** Tuổi, nhóm tuổi, BMI của người bệnh (dùng lại hàm của Family) */
  describePatient(patient) {
    return Family.describe(patient);
  },

  /** Các chất dị ứng người bệnh đã khai báo trong lưu ý (VD: "Dị ứng Penicillin" -> ["penicillin"]) */
  extractAllergens(notes) {
    const text = Utils.normalize(notes);
    const allergens = [];
    const pattern = /di ung\s+(?:voi\s+)?([^,.;\n]+)/g;
    let match = pattern.exec(text);
    while (match) {
      allergens.push(match[1].trim());
      match = pattern.exec(text);
    }
    return allergens;
  },

  /** Ngữ cảnh để kiểm tra thuốc: nhãn bệnh nền, dị ứng, tuổi */
  drugContext(patient) {
    return {
      tags: Emergency.collectTags(patient),
      allergens: Doctor.extractAllergens(patient.notes),
      age: Utils.calcAge(patient.dob),
    };
  },

  /**
   * Kiểm tra 1 tên thuốc với hồ sơ người bệnh.
   * @returns {string[]} Danh sách cảnh báo (rỗng nếu không phát hiện vấn đề)
   */
  checkDrug(drugName, context) {
    const drug = Utils.normalize(drugName);
    if (!drug) return [];
    const warnings = DRUG_ALERT_RULES
      .filter((rule) => rule.when(context) && rule.drugs.some((keyword) => drug.includes(keyword)))
      .map((rule) => rule.message);
    // Trùng trực tiếp với chất dị ứng đã khai báo (VD: dị ứng "ibuprofen")
    context.allergens.forEach((allergen) => {
      const words = allergen.split(/\s+/).filter((w) => w.length >= 5);
      if (words.some((w) => drug.includes(w))) warnings.push(`Người bệnh đã khai báo DỊ ỨNG: "${allergen}".`);
    });
    return [...new Set(warnings)];
  },

  /** HTML ảnh đại diện theo nhóm tuổi */
  avatarHTML(patient, extraClass = '') {
    const { group } = Doctor.describePatient(patient);
    const tone = group.key === 'child' ? 'avatar--child' : group.key === 'elderly' ? 'avatar--elderly' : '';
    return `<span class="avatar ${tone} ${extraClass}">${Utils.escapeHTML(Utils.initials(patient.fullName))}</span>`;
  },

  /** Dòng mô tả ngắn: "8 tuổi · Nam · Trẻ em" */
  patientLine(patient) {
    const esc = Utils.escapeHTML;
    const info = Doctor.describePatient(patient);
    const parts = [info.ageText, patient.gender].filter(Boolean).map(esc);
    return `${parts.join(' · ')} <span class="tag tag--${info.group.key}">${esc(info.group.label)}</span>`;
  },

  /** Lý do khám / triệu chứng người bệnh khai khi đặt lịch */
  reasonText(appt) {
    if (appt.type === 'revisit') {
      return `Tái khám sau chẩn đoán "${appt.previousDiagnosis || 'lần trước'}"${appt.reason ? `. Hiện tại: ${appt.reason}` : ''}`;
    }
    return appt.symptoms || appt.reason || '';
  },

  /** Tag trạng thái của 1 lịch hẹn */
  statusTag(appt) {
    if (appt.status === 'completed') return '<span class="tag tag--good">Đã khám</span>';
    if (appt.status === 'cancelled') return '<span class="tag tag--danger">Bệnh nhân đã hủy</span>';
    if (Doctor.isOverdue(appt)) return '<span class="tag tag--warning">Quá giờ hẹn</span>';
    if (appt.date === Utils.todayISO()) return '<span class="tag tag--info">Hôm nay</span>';
    return '<span class="tag tag--muted">Chờ khám</span>';
  },

  /** Khối cảnh báo dị ứng / lưu ý đặc biệt (màu đỏ, luôn hiện đầu tiên) */
  notesAlertHTML(patient) {
    if (!patient.notes) return '';
    return `<p class="dr-alert">${Utils.icon('alert')}<span><strong>Lưu ý:</strong> ${Utils.escapeHTML(patient.notes)}</span></p>`;
  },

  /** Danh sách bệnh nền dạng thẻ */
  conditionsHTML(patient, emptyText = '') {
    const conditions = Family.conditionNames(patient);
    if (!conditions.length) return emptyText ? `<p class="muted">${emptyText}</p>` : '';
    return `<div class="chip-list">${conditions.map((c) => `<span class="chip chip--static">${Utils.escapeHTML(c)}</span>`).join('')}</div>`;
  },

  /** Danh sách thuốc trong đơn */
  rxListHTML(prescription) {
    const esc = Utils.escapeHTML;
    if (!prescription || !prescription.length) return '<p class="muted">Không kê đơn thuốc.</p>';
    return `<ul class="rx-list">${prescription.map((rx) => `
      <li>${Utils.icon('pill')}<div><strong>${esc(rx.drug)}</strong><small>${esc(rx.usage)}${rx.days ? ` – ${rx.days} ngày` : ''}</small></div></li>`).join('')}</ul>`;
  },

  /* -------------------------------------------------------------------
   * TRANG LỊCH KHÁM
   * ----------------------------------------------------------------- */
  renderHeader() {
    const doctor = Doctor.doctor;
    const specialty = SPECIALTY_INDEX[doctor.specialty];
    const today = Utils.todayISO();
    document.getElementById('dr-avatar').textContent = Utils.initials(doctor.name);
    document.getElementById('dr-today').textContent = `${Utils.weekdayName(today)}, ${Utils.formatDate(today)}`;
    document.getElementById('dr-name').textContent = `BS. ${doctor.name}`;
    document.getElementById('dr-specialty').textContent = `${doctor.title} · ${specialty.name} · ${specialty.room}`;
  },

  /** Lọc danh sách theo bộ lọc đang chọn */
  filtered(filter) {
    const today = Utils.todayISO();
    const asc = (a, b) => Doctor.sortKey(a).localeCompare(Doctor.sortKey(b));
    const desc = (a, b) => -asc(a, b);
    const list = Doctor.appointments;
    if (filter === 'waiting') return list.filter((a) => a.status === 'booked').sort(asc);
    if (filter === 'today') return list.filter((a) => a.date === today && a.status !== 'cancelled').sort(asc);
    if (filter === 'done') {
      return list.filter((a) => a.status === 'completed')
        .sort((a, b) => String(b.completedAt).localeCompare(String(a.completedAt)));
    }
    return list.filter((a) => a.status === 'cancelled').sort(desc);
  },

  renderStats() {
    document.getElementById('dr-stat-waiting').textContent = Doctor.filtered('waiting').length;
    document.getElementById('dr-stat-today').textContent = Doctor.filtered('today').length;
    document.getElementById('dr-stat-done').textContent = Doctor.filtered('done').length;
  },

  /** HTML 1 thẻ lịch khám */
  appointmentCardHTML(appt) {
    const esc = Utils.escapeHTML;
    const type = APPOINTMENT_TYPES[appt.type];
    const patient = appt.patient;
    const reason = Doctor.reasonText(appt);
    const typeLabel = appt.type === 'tele' ? `${appt.mode === 'video' ? 'Gọi video' : 'Chat'} ${appt.duration ? `${appt.duration} phút` : ''}` : type.label;
    const when = `${Utils.weekdayName(appt.date)}, ${Utils.formatDate(appt.date)} – ${appt.time}`;

    let actions = `<button type="button" class="btn btn-soft btn-sm" data-dr-record="${esc(appt.id)}">${Utils.icon('user')} Xem hồ sơ</button>`;
    if (appt.status === 'booked') {
      if (appt.type === 'tele') {
        actions += `<button type="button" class="btn btn-soft btn-sm" data-dr-call="${esc(appt.id)}">${Utils.icon(appt.mode === 'video' ? 'video' : 'message')} Bắt đầu tư vấn</button>`;
      }
      actions += `<button type="button" class="btn btn-primary btn-sm" data-dr-examine="${esc(appt.id)}">${Utils.icon('clipboard')} Ghi kết quả khám</button>`;
    }

    // Lịch đã khám: tóm tắt kết quả
    const resultHTML = appt.status === 'completed'
      ? `<div class="dr-result-summary">
          <p><strong>Chẩn đoán:</strong> ${esc(appt.diagnosis)}</p>
          <p class="muted">${appt.prescription.length ? `${appt.prescription.length} loại thuốc` : 'Không kê đơn'}${appt.revisitDate ? ` · Hẹn tái khám ${Utils.formatDate(appt.revisitDate)}` : ''}</p>
        </div>`
      : '';

    return `
      <article class="appt-card dr-appt-card${Doctor.isOverdue(appt) ? ' is-overdue' : ''}">
        ${Doctor.avatarHTML(patient)}
        <div class="appt-card__body">
          <div class="appt-card__top">
            <h3 class="appt-card__title">${esc(patient.fullName)}</h3>
            ${Doctor.statusTag(appt)}
          </div>
          <p class="dr-appt-card__line">${Doctor.patientLine(patient)}</p>
          <div class="dr-appt-card__when">
            <span class="appt-card__time">${Utils.icon('clock')} ${esc(when)}</span>
            <span class="tag tone-${type.tone}">${Utils.icon(type.icon)} ${esc(typeLabel)}</span>
          </div>
          ${reason ? `<p class="dr-appt-card__reason"><strong>${appt.type === 'tele' ? 'Triệu chứng' : 'Lý do khám'}:</strong> ${esc(reason)}</p>` : ''}
          ${appt.status === 'booked' ? Doctor.notesAlertHTML(patient) + Doctor.conditionsHTML(patient) : ''}
          ${resultHTML}
          <div class="appt-card__actions">${actions}</div>
        </div>
      </article>`;
  },

  renderAppointments() {
    const filter = Doctor.filter;
    document.querySelectorAll('#doctor-screen [data-dr-filter]').forEach((button) => {
      button.classList.toggle('is-active', button.dataset.drFilter === filter);
    });
    const list = Doctor.filtered(filter);
    const emptyText = {
      waiting: 'Không còn bệnh nhân nào chờ khám.',
      today: 'Hôm nay bạn chưa có lịch khám nào.',
      done: 'Chưa có lượt khám nào được hoàn tất.',
      cancelled: 'Không có lịch hẹn nào bị hủy.',
    };
    document.getElementById('dr-appointments').innerHTML = list.length
      ? list.map(Doctor.appointmentCardHTML).join('')
      : `<div class="empty-state">${Utils.icon('calendar-check')}<p>${emptyText[filter]}</p></div>`;
  },

  /** Mô phỏng bắt đầu buổi tư vấn từ xa */
  startTele(appointmentId) {
    const appt = Doctor.appointments.find((a) => a.id === appointmentId);
    if (!appt) return;
    const mode = appt.mode === 'video' ? 'gọi video' : 'chat';
    UI.toast(`Đang mở phòng ${mode} với ${appt.patient.fullName}... (bản demo: chưa kết nối máy chủ gọi video thật)`, 'info');
  },

  /* -------------------------------------------------------------------
   * TRANG DANH SÁCH BỆNH NHÂN
   * ----------------------------------------------------------------- */
  /** Gom lịch hẹn thành danh sách người bệnh (mỗi người 1 dòng, hồ sơ lấy từ lịch mới nhất) */
  patientList() {
    const byKey = new Map();
    [...Doctor.appointments]
      .sort((a, b) => Doctor.sortKey(a).localeCompare(Doctor.sortKey(b)))
      .forEach((appt) => {
        const entry = byKey.get(appt.patientKey) || { key: appt.patientKey, visits: 0, next: null, last: null };
        entry.patient = appt.patient;
        entry.contact = appt.contact;
        entry.latest = appt;
        if (appt.status === 'completed') {
          entry.visits += 1;
          entry.last = appt;
        }
        if (appt.status === 'booked' && !entry.next) entry.next = appt;
        byKey.set(appt.patientKey, entry);
      });
    return [...byKey.values()].sort((a, b) => a.patient.fullName.localeCompare(b.patient.fullName, 'vi'));
  },

  renderPatients() {
    const esc = Utils.escapeHTML;
    const keyword = Utils.normalize(document.getElementById('dr-patient-search').value.trim());
    const all = Doctor.patientList();
    const list = all.filter((entry) => {
      if (!keyword) return true;
      const haystack = Utils.normalize([
        entry.patient.fullName, entry.contact.ownerName, entry.contact.phone, entry.patient.notes,
        ...Family.conditionNames(entry.patient),
      ].join(' '));
      return haystack.includes(keyword);
    });

    const container = document.getElementById('dr-patients');
    if (!all.length) {
      container.innerHTML = `<div class="empty-state">${Utils.icon('users')}<p>Chưa có bệnh nhân nào đặt lịch với bạn.</p></div>`;
      return;
    }
    if (!list.length) {
      container.innerHTML = `<div class="empty-state">${Utils.icon('search')}<p>Không tìm thấy bệnh nhân phù hợp với "${esc(document.getElementById('dr-patient-search').value)}".</p></div>`;
      return;
    }
    container.innerHTML = list.map((entry) => {
      const conditions = Family.conditionNames(entry.patient);
      // Mở hồ sơ từ lịch sắp tới (nếu có) để bác sĩ có thể ghi kết quả ngay
      const recordId = (entry.next || entry.latest).id;
      return `
        <article class="dr-patient-card">
          ${Doctor.avatarHTML(entry.patient)}
          <div class="dr-patient-card__body">
            <h3>${esc(entry.patient.fullName)}</h3>
            <p class="dr-appt-card__line">${Doctor.patientLine(entry.patient)}</p>
            <p class="muted">${Utils.icon('phone')} ${esc(entry.contact.phone || '—')} (${esc(entry.contact.ownerName)})</p>
            ${conditions.length ? `<p class="muted">Bệnh nền: ${esc(conditions.join(', '))}</p>` : ''}
            <div class="dr-patient-card__tags">
              ${entry.patient.notes ? '<span class="tag tag--danger">Có lưu ý đặc biệt</span>' : ''}
              ${entry.next ? `<span class="tag tag--info">Hẹn ${Utils.formatDate(entry.next.date)} ${esc(entry.next.time)}</span>` : ''}
              <span class="tag tag--muted">Đã khám ${entry.visits} lần</span>
            </div>
          </div>
          <button type="button" class="btn btn-soft btn-sm" data-dr-record="${esc(recordId)}">Xem hồ sơ</button>
        </article>`;
    }).join('');
  },

  /* -------------------------------------------------------------------
   * HỒ SƠ SỨC KHỎE NGƯỜI BỆNH (modal)
   * ----------------------------------------------------------------- */
  openRecord(appointmentId) {
    const appt = Doctor.appointments.find((a) => a.id === appointmentId);
    if (!appt) return;
    const esc = Utils.escapeHTML;
    const patient = appt.patient;
    const info = Doctor.describePatient(patient);
    const bmiText = info.bmi ? `${info.bmi.value} – ${info.bmi.label}` : 'Chưa đủ chiều cao / cân nặng';
    const relationText = patient.relation === 'Chủ tài khoản'
      ? 'Chủ tài khoản'
      : `${patient.relation || 'Người thân'} của ${appt.contact.ownerName}`;

    const items = [
      ['Ngày sinh', patient.dob ? `${Utils.formatDate(patient.dob)} (${info.ageText})` : 'Chưa rõ'],
      ['Giới tính', patient.gender || 'Chưa rõ'],
      ['Chiều cao / Cân nặng', patient.height && patient.weight ? `${patient.height} cm / ${patient.weight} kg` : 'Chưa cập nhật'],
      ['Chỉ số BMI', bmiText],
      ['Mã thẻ BHYT', patient.bhyt || 'Không có'],
      ['Quan hệ', relationText],
    ];

    // Các lịch khác của người bệnh này với bác sĩ
    const otherVisits = Doctor.appointments
      .filter((a) => a.patientKey === appt.patientKey && a.id !== appt.id)
      .sort((a, b) => Doctor.sortKey(b).localeCompare(Doctor.sortKey(a)));

    const historyHTML = appt.history.length
      ? appt.history.map((h) => {
        const doctor = DOCTOR_INDEX[h.doctorId];
        const specialty = SPECIALTY_INDEX[h.specialty];
        return `
          <article class="dr-history-item">
            <div class="history-card__head">
              <div>
                <h4 class="history-card__diagnosis">${esc(h.diagnosis)}</h4>
                <p class="history-card__sub">${Utils.formatDate(h.date)} · ${esc(specialty ? specialty.name : '')} · ${esc(doctor ? `${doctor.title} ${doctor.name}` : '')}</p>
              </div>
              ${h.doctorId === Doctor.doctor.id ? '<span class="tag tag--info">Bạn khám</span>' : ''}
            </div>
            ${Doctor.rxListHTML(h.prescription)}
            ${h.advice ? `<p class="muted"><strong>Lời dặn:</strong> ${esc(h.advice)}</p>` : ''}
          </article>`;
      }).join('')
      : '<p class="muted">Chưa có lần khám nào được ghi nhận.</p>';

    document.getElementById('dr-record-title').textContent = `Hồ sơ: ${patient.fullName}`;
    document.getElementById('dr-record-body').innerHTML = `
      <div class="profile-card__head">
        ${Doctor.avatarHTML(patient, 'avatar--lg')}
        <div>
          <h3 class="dr-record__name">${esc(patient.fullName)}</h3>
          <p class="dr-appt-card__line">${Doctor.patientLine(patient)}</p>
        </div>
      </div>
      ${Doctor.notesAlertHTML(patient)}

      <h4 class="dr-section-title">Lần hẹn này</h4>
      <div class="dr-visit-box">
        <p>${Doctor.statusTag(appt)} <strong>${esc(`${Utils.weekdayName(appt.date)}, ${Utils.formatDate(appt.date)} – ${appt.time}`)}</strong> · ${esc(APPOINTMENT_TYPES[appt.type].label)} · Mã ${esc(appt.code)}</p>
        ${Doctor.reasonText(appt) ? `<p><strong>Lý do / triệu chứng:</strong> ${esc(Doctor.reasonText(appt))}</p>` : ''}
        ${appt.status === 'completed' ? `<p><strong>Chẩn đoán:</strong> ${esc(appt.diagnosis)}</p>` : ''}
      </div>

      <h4 class="dr-section-title">Thông tin sức khỏe</h4>
      <dl class="info-list">
        ${items.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}
        <div>
          <dt>Liên hệ (${esc(appt.contact.ownerName)})</dt>
          <dd>${appt.contact.phone ? `<a href="tel:${esc(appt.contact.phone)}">${esc(appt.contact.phone)}</a>` : 'Chưa có'}</dd>
        </div>
      </dl>

      <h4 class="dr-section-title">Bệnh nền</h4>
      ${Doctor.conditionsHTML(patient, 'Chưa ghi nhận bệnh nền.')}

      <h4 class="dr-section-title">Lịch sử khám & đơn thuốc</h4>
      <div class="stack">${historyHTML}</div>

      ${otherVisits.length ? `
        <h4 class="dr-section-title">Các lịch khác với bạn</h4>
        <ul class="dr-visit-list">
          ${otherVisits.map((a) => `<li>${Doctor.statusTag(a)} ${esc(Utils.formatDate(a.date))} ${esc(a.time)} · ${esc(APPOINTMENT_TYPES[a.type].label)}</li>`).join('')}
        </ul>` : ''}`;

    const examineButton = document.getElementById('dr-record-examine');
    examineButton.hidden = appt.status !== 'booked';
    examineButton.dataset.appointmentId = appt.id;
    UI.openModal('dr-record-modal');
  },

  /* -------------------------------------------------------------------
   * GHI KẾT QUẢ KHÁM (modal)
   * ----------------------------------------------------------------- */
  /** Người bệnh của lịch đang ghi kết quả (dùng cho kiểm tra thuốc) */
  resultContext: null,

  openResult(appointmentId) {
    const appt = Doctor.appointments.find((a) => a.id === appointmentId);
    if (!appt || appt.status !== 'booked') return;
    const esc = Utils.escapeHTML;
    const form = document.getElementById('dr-result-form');
    form.reset();
    UI.hideFormAlert(form);
    ['dr-diagnosis', 'dr-revisit-date'].forEach((id) => Auth.setFieldError(id, ''));
    document.getElementById('dr-result-appt-id').value = appt.id;
    document.getElementById('dr-rx-rows').innerHTML = '';
    Doctor.addRxRow();
    document.querySelectorAll('[data-revisit-days]').forEach((c) => c.classList.remove('is-active'));

    // Ngày tái khám phải sau hôm nay
    document.getElementById('dr-revisit-date').min = Utils.addDays(Utils.todayISO(), 1);

    Doctor.resultContext = Doctor.drugContext(appt.patient);
    const reason = Doctor.reasonText(appt);
    document.getElementById('dr-result-title').textContent = `Ghi kết quả khám – ${appt.patient.fullName}`;
    document.getElementById('dr-result-summary').innerHTML = `
      <div class="dr-visit-box">
        <div class="dr-visit-box__head">
          ${Doctor.avatarHTML(appt.patient)}
          <div>
            <strong>${esc(appt.patient.fullName)}</strong>
            <p class="dr-appt-card__line">${Doctor.patientLine(appt.patient)}</p>
          </div>
        </div>
        <p>${Utils.icon('clock')} ${esc(`${Utils.weekdayName(appt.date)}, ${Utils.formatDate(appt.date)} – ${appt.time}`)} · ${esc(APPOINTMENT_TYPES[appt.type].label)}</p>
        ${reason ? `<p><strong>Lý do / triệu chứng:</strong> ${esc(reason)}</p>` : ''}
        ${Doctor.conditionsHTML(appt.patient)}
      </div>
      ${Doctor.notesAlertHTML(appt.patient)}`;

    Doctor.renderRxWarnings();
    UI.openModal('dr-result-modal');
    document.getElementById('dr-diagnosis').focus();
  },

  /** Thêm 1 dòng thuốc vào đơn */
  addRxRow() {
    const row = document.createElement('div');
    row.className = 'rx-row';
    row.innerHTML = `
      <span class="rx-row__num" aria-hidden="true"></span>
      <input type="text" class="rx-drug" list="dr-drug-list" maxlength="100" placeholder="Tên thuốc, hàm lượng" aria-label="Tên thuốc">
      <input type="text" class="rx-usage" maxlength="200" placeholder="Cách dùng (VD: 1 viên × 2 lần/ngày sau ăn)" aria-label="Cách dùng">
      <input type="number" class="rx-days" min="1" max="365" inputmode="numeric" placeholder="Số ngày" aria-label="Số ngày dùng">
      <button type="button" class="icon-btn" data-rx-remove aria-label="Xóa thuốc này">${Utils.icon('trash')}</button>
      <p class="rx-row__warning" hidden></p>`;
    document.getElementById('dr-rx-rows').appendChild(row);
    Doctor.renumberRx();
  },

  /** Đánh lại số thứ tự các dòng thuốc */
  renumberRx() {
    document.querySelectorAll('#dr-rx-rows .rx-row').forEach((row, index) => {
      row.querySelector('.rx-row__num').textContent = index + 1;
    });
  },

  /** Đọc đơn thuốc từ form */
  readPrescription() {
    return [...document.querySelectorAll('#dr-rx-rows .rx-row')].map((row) => ({
      row,
      drug: row.querySelector('.rx-drug').value.trim(),
      usage: row.querySelector('.rx-usage').value.trim(),
      days: row.querySelector('.rx-days').value.trim(),
    }));
  },

  /** Kiểm tra từng thuốc và hiện cảnh báo ngay dưới dòng thuốc; trả về tổng số cảnh báo */
  renderRxWarnings() {
    if (!Doctor.resultContext) return 0;
    let total = 0;
    Doctor.readPrescription().forEach(({ row, drug }) => {
      const warnings = Doctor.checkDrug(drug, Doctor.resultContext);
      const box = row.querySelector('.rx-row__warning');
      row.classList.toggle('has-warning', warnings.length > 0);
      box.hidden = !warnings.length;
      box.innerHTML = warnings.map((w) => `${Utils.icon('alert')} ${Utils.escapeHTML(w)}`).join('<br>');
      total += warnings.length;
    });
    document.getElementById('dr-rx-warnings').textContent = total
      ? `Có ${total} cảnh báo về thuốc – vui lòng xem lại trước khi lưu.`
      : '';
    return total;
  },

  /** Chọn nhanh ngày tái khám (+7 / +14 / +30 ngày tính từ ngày khám; 0 = không hẹn) */
  setRevisitDays(days) {
    const input = document.getElementById('dr-revisit-date');
    const appt = Doctor.appointments.find((a) => a.id === document.getElementById('dr-result-appt-id').value);
    const today = Utils.todayISO();
    const base = appt && appt.date > today ? appt.date : today;
    input.value = days ? Utils.addDays(base, days) : '';
    Auth.setFieldError('dr-revisit-date', '');
    document.querySelectorAll('[data-revisit-days]').forEach((chip) => {
      chip.classList.toggle('is-active', Number(chip.dataset.revisitDays) === days);
    });
  },

  async submitResult(event) {
    event.preventDefault();
    const form = event.target;
    UI.hideFormAlert(form);
    const appt = Doctor.appointments.find((a) => a.id === document.getElementById('dr-result-appt-id').value);
    if (!appt) return;

    // 1. Chẩn đoán bắt buộc
    const diagnosis = document.getElementById('dr-diagnosis').value.trim();
    if (diagnosis.length < 3) {
      Auth.setFieldError('dr-diagnosis', 'Vui lòng nhập chẩn đoán (ít nhất 3 ký tự)');
      document.getElementById('dr-diagnosis').focus();
      return;
    }

    // 2. Đơn thuốc: bỏ dòng trống; dòng đã có tên thuốc phải đủ cách dùng và số ngày
    const allRows = Doctor.readPrescription();
    const rows = allRows.filter((r) => r.drug || r.usage || r.days);
    const invalid = rows.find((r) => !r.drug || !r.usage || !(Number(r.days) >= 1 && Number(r.days) <= 365));
    if (invalid) {
      const index = allRows.indexOf(invalid) + 1;
      const what = !invalid.drug ? 'tên thuốc' : !invalid.usage ? 'cách dùng' : 'số ngày dùng (1 – 365)';
      UI.showFormAlert(form, `Thuốc số ${index}: vui lòng nhập ${what}.`);
      const field = !invalid.drug ? '.rx-drug' : !invalid.usage ? '.rx-usage' : '.rx-days';
      invalid.row.querySelector(field).focus();
      return;
    }

    // 3. Ngày tái khám (nếu có) phải sau hôm nay
    const revisitDate = document.getElementById('dr-revisit-date').value;
    if (revisitDate && revisitDate <= Utils.todayISO()) {
      Auth.setFieldError('dr-revisit-date', 'Ngày tái khám phải sau hôm nay');
      return;
    }

    // 4. Cảnh báo thuốc xung đột -> bác sĩ phải xác nhận
    const warningCount = Doctor.renderRxWarnings();
    if (warningCount) {
      const agreed = await UI.confirm(
        `Đơn thuốc có ${warningCount} cảnh báo liên quan đến dị ứng / bệnh nền của người bệnh. Bạn đã cân nhắc và vẫn muốn lưu đơn?`,
        'Vẫn lưu đơn',
      );
      if (!agreed) return;
    }

    // 5. Lịch hẹn ở ngày tương lai -> hỏi lại cho chắc
    if (appt.date > Utils.todayISO()) {
      const agreed = await UI.confirm(
        `Lịch hẹn này vào ${Utils.weekdayName(appt.date)}, ${Utils.formatDate(appt.date)} (chưa tới ngày). Bạn vẫn muốn ghi kết quả khám?`,
        'Vẫn ghi kết quả',
      );
      if (!agreed) return;
    }

    const submitButton = document.getElementById('dr-result-submit');
    UI.setLoading(submitButton, true);
    try {
      const updated = await Api.request('POST', `/api/doctor/appointments/${appt.id}/complete`, {
        diagnosis,
        prescription: rows.map((r) => ({ drug: r.drug, usage: r.usage, days: Number(r.days) })),
        advice: document.getElementById('dr-advice').value.trim(),
        revisitDate: revisitDate || null,
      });
      Object.assign(appt, updated);
      UI.closeModal('dr-result-modal');
      UI.toast(`Đã lưu kết quả khám của ${appt.patient.fullName}. Người bệnh đã nhận được đơn thuốc.`, 'success');
      // Tải lại để lịch sử khám của người bệnh cập nhật
      await Doctor.load();
    } catch (error) {
      if (error.field) Auth.setFieldError(error.field, error.message);
      else UI.showFormAlert(form, error.message);
    } finally {
      UI.setLoading(submitButton, false);
    }
  },

  /* -------------------------------------------------------------------
   * TRANG CÁ NHÂN BÁC SĨ
   * ----------------------------------------------------------------- */
  renderProfile() {
    const esc = Utils.escapeHTML;
    const doctor = Doctor.doctor;
    const user = Doctor.user;
    const specialty = SPECIALTY_INDEX[doctor.specialty];
    const patients = Doctor.patientList().length;
    const items = [
      ['Tên tài khoản', user.username],
      ['Email', user.email],
      ['Chuyên khoa', specialty.name],
      ['Phòng khám', specialty.room],
      ['Kinh nghiệm', `${doctor.experience} năm`],
      ['Lịch làm việc', App.workDaysText(doctor.workDays)],
      ['Phí khám dịch vụ', Utils.formatCurrency(doctor.fee)],
      ['Phí tư vấn từ xa', Utils.formatCurrency(doctor.teleFee)],
      ['Số bệnh nhân', `${patients} người`],
      ['Lượt khám đã hoàn tất', `${Doctor.filtered('done').length} lượt`],
    ];
    document.getElementById('dr-profile-card').innerHTML = `
      <div class="profile-card__head">
        <span class="avatar avatar--lg">${esc(Utils.initials(doctor.name))}</span>
        <div>
          <h2>${esc(`${doctor.title} ${doctor.name}`)}</h2>
          <p class="muted">${esc(specialty.name)} – ${esc(HOSPITAL_INFO.name)}</p>
        </div>
      </div>
      <dl class="info-list">
        ${items.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}
      </dl>`;
  },
};
