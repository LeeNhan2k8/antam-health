/* =====================================================================
 * FILE: js/emergency.js
 * MỤC ĐÍCH: Module GỌI CẤP CỨU 115 & SƠ CẤP CỨU THÔNG MINH
 *   Bảng cấp cứu gồm 3 phần:
 *   1. Kích hoạt cuộc gọi tel:115 + Địa chỉ & SĐT cỡ chữ cực lớn.
 *   2. Chọn nhanh người đang gặp nạn (chủ tài khoản / thành viên gia đình).
 *   3. Hướng dẫn sơ cứu CÁ NHÂN HÓA: đọc bệnh nền + lưu ý đặc biệt của người được
 *      chọn để hiển thị đúng các bước cần làm trong lúc chờ xe 115.
 *   Kèm các tab sơ cứu nhanh (CPR, Hóc dị vật, Đột quỵ FAST, Chảy máu nặng)
 *   và máy đếm nhịp ép tim 110 lần/phút.
 * PHỤ THUỘC: data.js (FIRST_AID_*, QUICK_FIRST_AID, NOTE_KEYWORDS, DISEASE_INDEX, Utils),
 *            auth.js (Auth.currentUser), family.js (Family), app.js (UI)
 * ===================================================================== */
'use strict';

const Emergency = {
  /** Id người đang được chọn là nạn nhân (mặc định chủ tài khoản) */
  selectedId: 'owner',

  /** Tab sơ cứu nhanh đang mở */
  activeQuickTab: QUICK_FIRST_AID[0].id,

  /** Trạng thái máy đếm nhịp ép tim */
  metronome: { timer: null, audioCtx: null },

  /* -------------------------------------------------------------------
   * KHỞI TẠO
   * ----------------------------------------------------------------- */
  init() {
    // Mọi nút có thuộc tính data-open-emergency đều mở bảng cấp cứu
    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-open-emergency]')) Emergency.open();
    });

    // Chọn người gặp nạn
    document.getElementById('em-victims').addEventListener('click', (e) => {
      const button = e.target.closest('[data-victim-id]');
      if (button) Emergency.selectVictim(button.dataset.victimId);
    });

    // Chuyển tab sơ cứu nhanh
    document.getElementById('em-quick-tabs').addEventListener('click', (e) => {
      const tab = e.target.closest('[data-quick-tab]');
      if (tab) Emergency.renderQuickTab(tab.dataset.quickTab);
    });

    // Bật / tắt máy đếm nhịp ép tim (nút nằm trong nội dung tab CPR)
    document.getElementById('em-quick-content').addEventListener('click', (e) => {
      if (e.target.closest('#metronome-toggle')) Emergency.toggleMetronome();
    });

    // Sao chép nội dung đọc cho tổng đài
    document.getElementById('em-copy-script').addEventListener('click', () => Emergency.copyScript());

    // Tắt máy đếm nhịp khi đóng bảng cấp cứu
    document.getElementById('emergency-modal').addEventListener('modal:closed', () => Emergency.stopMetronome());
  },

  /* -------------------------------------------------------------------
   * MỞ BẢNG CẤP CỨU
   * ----------------------------------------------------------------- */
  open() {
    const user = Auth.currentUser;
    if (!user) return;

    // Phần 1: Địa chỉ & SĐT cỡ chữ lớn
    document.getElementById('em-address').textContent = user.address;
    document.getElementById('em-phone').textContent = Emergency.formatPhone(user.phone);

    // Nếu người đã chọn trước đó không còn tồn tại -> quay về chủ tài khoản
    if (!Family.getById(Emergency.selectedId)) Emergency.selectedId = 'owner';

    Emergency.renderVictims();
    Emergency.renderPersonalGuide();
    Emergency.renderQuickTabs();
    Emergency.renderQuickTab(Emergency.activeQuickTab);

    UI.openModal('emergency-modal');
    // Cuộn về đầu bảng để nút GỌI 115 luôn hiện ra đầu tiên
    document.querySelector('#emergency-modal .modal__body').scrollTop = 0;
  },

  /** Định dạng SĐT cho dễ đọc: 0912345678 -> 0912 345 678 */
  formatPhone(phone) {
    const p = String(phone || '');
    return p.length === 10 ? `${p.slice(0, 4)} ${p.slice(4, 7)} ${p.slice(7)}` : p;
  },

  /* -------------------------------------------------------------------
   * PHẦN 2: CHỌN NGƯỜI GẶP NẠN
   * ----------------------------------------------------------------- */
  renderVictims() {
    const esc = Utils.escapeHTML;
    document.getElementById('em-victims').innerHTML = Family.members.map((member) => {
      const info = Family.describe(member);
      const selected = member.id === Emergency.selectedId;
      return `
        <button type="button" class="victim-btn" role="radio" aria-checked="${selected}" data-victim-id="${esc(member.id)}">
          <span class="avatar avatar--${info.group.key}">${esc(Utils.initials(member.fullName))}</span>
          <span>
            <strong>${esc(member.fullName)}</strong>
            <small>${esc(member.relation)} · ${esc(info.ageText)}</small>
          </span>
        </button>`;
    }).join('');
    Emergency.renderScript();
  },

  /** Đổi người gặp nạn -> cập nhật hướng dẫn tương ứng */
  selectVictim(memberId) {
    Emergency.selectedId = memberId;
    document.querySelectorAll('#em-victims .victim-btn').forEach((btn) => {
      btn.setAttribute('aria-checked', String(btn.dataset.victimId === memberId));
    });
    Emergency.renderScript();
    Emergency.renderPersonalGuide();
  },

  /** Soạn sẵn nội dung đọc cho điều phối viên 115 */
  buildScript(member) {
    const user = Auth.currentUser;
    const info = Family.describe(member);
    const conditions = Family.conditionNames(member);
    const parts = [
      `Tôi cần xe cấp cứu tại địa chỉ: ${user.address}.`,
      `Số điện thoại liên hệ: ${Emergency.formatPhone(user.phone)}.`,
      `Người bệnh: ${member.fullName}${member.gender ? `, ${member.gender.toLowerCase()}` : ''}, ${info.ageText}.`,
      `Tiền sử bệnh: ${conditions.length ? conditions.join(', ') : 'chưa ghi nhận bệnh nền'}.`,
    ];
    if (member.notes) parts.push(`Lưu ý: ${member.notes}.`);
    parts.push('Tình trạng hiện tại: (mô tả ngắn gọn điều đang xảy ra).');
    return parts.join(' ');
  },

  /** Hiển thị nội dung đọc cho tổng đài */
  renderScript() {
    const member = Family.getById(Emergency.selectedId);
    document.getElementById('em-script-text').textContent = member ? Emergency.buildScript(member) : '';
  },

  /** Sao chép nội dung vào bộ nhớ tạm (để dán vào tin nhắn nếu cần) */
  async copyScript() {
    const text = document.getElementById('em-script-text').textContent;
    try {
      await navigator.clipboard.writeText(text);
      UI.toast('Đã sao chép nội dung', 'success');
    } catch (error) {
      // Trình duyệt chặn clipboard (ví dụ mở bằng file://) -> dùng cách dự phòng
      const temp = document.createElement('textarea');
      temp.value = text;
      document.body.appendChild(temp);
      temp.select();
      const ok = document.execCommand('copy');
      temp.remove();
      UI.toast(ok ? 'Đã sao chép nội dung' : 'Không sao chép được, vui lòng đọc trực tiếp trên màn hình', ok ? 'success' : 'error');
    }
  },

  /* -------------------------------------------------------------------
   * PHẦN 3: HƯỚNG DẪN SƠ CỨU CÁ NHÂN HÓA
   * ----------------------------------------------------------------- */

  /**
   * Thu thập các "nhãn sơ cứu" của 1 người từ:
   *  (a) bệnh nền đã chọn trong danh mục, (b) bệnh tự nhập & lưu ý đặc biệt (dò từ khóa),
   *  (c) nhóm tuổi (trẻ em có tiền sử co giật / hen -> thêm hướng dẫn hạ sốt).
   * Trả về danh sách nhãn đã sắp theo mức độ ưu tiên.
   */
  collectTags(member) {
    const tags = new Set();

    // (a) Bệnh nền chọn sẵn
    (member.diseases || []).forEach((id) => {
      (DISEASE_INDEX[id]?.tags || []).forEach((tag) => tags.add(tag));
    });

    // (b) Dò từ khóa trong bệnh tự nhập và lưu ý (so khớp không dấu)
    const freeText = Utils.normalize([member.notes, ...(member.customDiseases || [])].join(' '));
    NOTE_KEYWORDS.forEach((rule) => {
      if (rule.keywords.some((keyword) => freeText.includes(Utils.normalize(keyword)))) tags.add(rule.tag);
    });

    // (c) Trẻ em có nguy cơ co giật hoặc hen: thêm hướng dẫn hạ sốt đúng cách
    const { group } = Family.describe(member);
    if (group.key === 'child' && (tags.has('seizure') || tags.has('asthma'))) tags.add('child_fever');

    return FIRST_AID_PRIORITY.filter((tag) => tags.has(tag));
  },

  /** Tạo HTML cho 1 thẻ hướng dẫn sơ cứu */
  guideCardHTML(guide) {
    const esc = Utils.escapeHTML;
    const steps = guide.steps.map((step) => `<li>${esc(step)}</li>`).join('');
    const donts = guide.donts.length
      ? `<div class="guide-donts">
           <strong>${Utils.icon('x')} TUYỆT ĐỐI KHÔNG:</strong>
           <ul>${guide.donts.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>
         </div>`
      : '';
    return `
      <article class="guide-card guide-card--${guide.level}">
        <h4>${esc(guide.title)}</h4>
        <p class="guide-card__signs"><strong>Dấu hiệu:</strong> ${esc(guide.signs)}</p>
        <ol>${steps}</ol>
        ${donts}
      </article>`;
  },

  /** Vẽ phần hướng dẫn cá nhân hóa cho người đang được chọn */
  renderPersonalGuide() {
    const container = document.getElementById('em-personal-guide');
    const member = Family.getById(Emergency.selectedId);
    if (!member) {
      container.innerHTML = '';
      return;
    }
    const esc = Utils.escapeHTML;
    const info = Family.describe(member);
    const conditions = Family.conditionNames(member);
    const tags = Emergency.collectTags(member);

    // Tóm tắt hồ sơ của người gặp nạn
    const summaryHTML = `
      <div class="victim-summary">
        <h4>${esc(member.fullName)} – ${esc(info.ageText)} <span class="tag tag--${info.group.key}">${esc(info.group.label)}</span></h4>
        <p class="muted">${conditions.length ? 'Bệnh nền đã ghi nhận:' : 'Chưa ghi nhận bệnh nền trong hồ sơ.'}</p>
        ${conditions.length ? `<div class="chip-list">${conditions.map((c) => `<span class="chip chip--static">${esc(c)}</span>`).join('')}</div>` : ''}
        ${member.notes ? `<p class="victim-summary__notes">⚠ Lưu ý đặc biệt: ${esc(member.notes)}</p>` : ''}
      </div>`;

    // Dải nhắc ưu tiên luôn hiển thị
    const priorityHTML = `
      <div class="priority-banner">
        ${Utils.icon('alert')}
        <span>Ưu tiên: Gọi 115 → kiểm tra ý thức &amp; nhịp thở → nếu bất tỉnh và không thở bình thường, ÉP TIM NGAY (tab "Ngừng tim – CPR" bên dưới).</span>
      </div>`;

    // Các thẻ hướng dẫn theo bệnh nền; nếu không có thì dùng hướng dẫn chung
    const guidesHTML = tags.length
      ? tags.map((tag) => Emergency.guideCardHTML(FIRST_AID_GUIDES[tag])).join('')
      : Emergency.guideCardHTML(GENERAL_FIRST_AID);

    container.innerHTML = summaryHTML + priorityHTML + guidesHTML;
  },

  /* -------------------------------------------------------------------
   * TAB SƠ CỨU NHANH
   * ----------------------------------------------------------------- */
  renderQuickTabs() {
    document.getElementById('em-quick-tabs').innerHTML = QUICK_FIRST_AID.map((item) => `
      <button type="button" class="em-tab ${item.id === Emergency.activeQuickTab ? 'is-active' : ''}" role="tab"
        aria-selected="${item.id === Emergency.activeQuickTab}" data-quick-tab="${item.id}">${Utils.escapeHTML(item.title)}</button>`).join('');
  },

  /** Hiển thị nội dung 1 tab sơ cứu nhanh */
  renderQuickTab(tabId) {
    Emergency.stopMetronome();
    Emergency.activeQuickTab = tabId;
    const esc = Utils.escapeHTML;
    const item = QUICK_FIRST_AID.find((q) => q.id === tabId);

    document.querySelectorAll('#em-quick-tabs .em-tab').forEach((tab) => {
      const active = tab.dataset.quickTab === tabId;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
    });

    const sectionsHTML = item.sections.map((section) => `
      <h5>${esc(section.heading)}</h5>
      <ol>${section.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>`).join('');

    // Tab CPR có thêm máy đếm nhịp giúp ép tim đúng tốc độ
    const metronomeHTML = item.metronome
      ? `<div class="metronome">
           <span class="metronome__dot" id="metronome-dot" aria-hidden="true"></span>
           <p>Bật nhịp đếm 110 lần/phút – ép tim theo mỗi tiếng "bíp" và chấm đỏ.</p>
           <button type="button" class="btn btn-danger btn-sm" id="metronome-toggle">Bật nhịp</button>
         </div>`
      : '';

    document.getElementById('em-quick-content').innerHTML = sectionsHTML + metronomeHTML;
  },

  /* -------------------------------------------------------------------
   * MÁY ĐẾM NHỊP ÉP TIM (110 nhịp/phút, nằm trong khoảng chuẩn 100–120)
   * ----------------------------------------------------------------- */
  toggleMetronome() {
    if (Emergency.metronome.timer) Emergency.stopMetronome();
    else Emergency.startMetronome();
  },

  startMetronome() {
    const intervalMs = Math.round(60000 / 110);
    const dot = document.getElementById('metronome-dot');
    const button = document.getElementById('metronome-toggle');
    // Tạo bộ phát âm thanh (trình duyệt chỉ cho phép sau khi người dùng bấm)
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      Emergency.metronome.audioCtx = Emergency.metronome.audioCtx || new AudioContextClass();
    } catch (error) {
      Emergency.metronome.audioCtx = null;
    }

    const beat = () => {
      // Hiệu ứng chấm đỏ nháy
      dot.classList.add('is-beat');
      setTimeout(() => dot.classList.remove('is-beat'), 120);
      // Tiếng bíp ngắn 880Hz
      const ctx = Emergency.metronome.audioCtx;
      if (ctx) {
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        oscillator.frequency.value = 880;
        gain.gain.setValueAtTime(0.25, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
        oscillator.connect(gain).connect(ctx.destination);
        oscillator.start();
        oscillator.stop(ctx.currentTime + 0.1);
      }
    };

    beat();
    Emergency.metronome.timer = setInterval(beat, intervalMs);
    button.textContent = 'Tắt nhịp';
  },

  stopMetronome() {
    clearInterval(Emergency.metronome.timer);
    Emergency.metronome.timer = null;
    const button = document.getElementById('metronome-toggle');
    if (button) button.textContent = 'Bật nhịp';
  },
};
