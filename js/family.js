/* =====================================================================
 * FILE: js/family.js
 * MỤC ĐÍCH: Module QUẢN LÝ HỒ SƠ GIA ĐÌNH
 *   - Hiển thị danh sách thẻ thành viên (mặc định có Chủ tài khoản).
 *   - Modal thêm / sửa thành viên: tự tính tuổi + nhóm tuổi, tự tính BMI.
 *   - Ô "Thêm bệnh nền": danh sách checkbox phân nhóm (Trẻ em / Người lớn /
 *     Người cao tuổi) lấy từ data.js + ô tự nhập bệnh khác.
 *   - Ô "Lưu ý đặc biệt" cho từng người.
 *   - Khi danh sách thay đổi -> báo App cập nhật các ô chọn bệnh nhân.
 * PHỤ THUỘC: data.js (Api, Utils, CHRONIC_DISEASES, DISEASE_INDEX, RELATIONSHIPS),
 *            auth.js (Auth.validateBHYT), app.js (UI, App – gọi lúc chạy)
 * ===================================================================== */
'use strict';

const Family = {
  /** Danh sách thành viên đã tải từ máy chủ */
  members: [],

  /** Trạng thái tạm của form bệnh nền đang soạn */
  draft: {
    diseases: new Set(),  // id các bệnh nền đã tick
    customDiseases: [],   // các bệnh tự nhập
  },

  /* -------------------------------------------------------------------
   * KHỞI TẠO: gắn sự kiện cho nút thêm, form, bảng bệnh nền
   * ----------------------------------------------------------------- */
  init() {
    // Đổ danh sách mối quan hệ vào ô chọn
    const relationSelect = document.getElementById('m-relation');
    relationSelect.innerHTML = '<option value="">— Chọn mối quan hệ —</option>'
      + RELATIONSHIPS.map((r) => `<option value="${Utils.escapeHTML(r)}">${Utils.escapeHTML(r)}</option>`).join('');

    // Không cho chọn ngày sinh tương lai
    document.getElementById('m-dob').max = Utils.todayISO();

    // Nút "+ Thêm thành viên gia đình"
    document.getElementById('add-member-btn').addEventListener('click', () => Family.openForm());

    // Tự tính tuổi & BMI mỗi khi người dùng thay đổi dữ liệu
    ['m-dob', 'm-height', 'm-weight'].forEach((id) => {
      document.getElementById(id).addEventListener('input', () => Family.updateComputed());
    });

    // Tự in hoa mã BHYT
    document.getElementById('m-bhyt').addEventListener('input', (e) => {
      e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    });

    // Nút mở / đóng bảng chọn bệnh nền
    const toggle = document.getElementById('m-disease-toggle');
    toggle.addEventListener('click', () => Family.toggleDiseasePanel());

    // Tick / bỏ tick bệnh nền (ủy quyền sự kiện cho cả nhóm checkbox)
    document.getElementById('m-disease-groups').addEventListener('change', (e) => {
      if (e.target.name !== 'm-disease') return;
      if (e.target.checked) Family.draft.diseases.add(e.target.value);
      else Family.draft.diseases.delete(e.target.value);
      Family.renderDiseaseChips();
    });

    // Tìm nhanh bệnh nền
    document.getElementById('m-disease-search').addEventListener('input', (e) => Family.filterDiseases(e.target.value));

    // Thêm bệnh tự nhập (bấm nút hoặc Enter)
    const customInput = document.getElementById('m-disease-custom');
    document.getElementById('m-disease-custom-add').addEventListener('click', () => Family.addCustomDisease());
    customInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        Family.addCustomDisease();
      }
    });

    // Bấm dấu × trên chip để gỡ bệnh nền
    document.getElementById('m-disease-chips').addEventListener('click', (e) => {
      const button = e.target.closest('[data-remove-disease]');
      if (!button) return;
      const { removeDisease, kind } = button.dataset;
      if (kind === 'custom') {
        Family.draft.customDiseases = Family.draft.customDiseases.filter((d) => d !== removeDisease);
      } else {
        Family.draft.diseases.delete(removeDisease);
        const checkbox = document.querySelector(`input[name="m-disease"][value="${removeDisease}"]`);
        if (checkbox) checkbox.checked = false;
      }
      Family.renderDiseaseChips();
    });

    // Gửi form lưu thành viên
    document.getElementById('member-form').addEventListener('submit', (e) => Family.handleSubmit(e));

    // Nút Sửa / Xóa / Đặt khám trên thẻ thành viên (ủy quyền sự kiện)
    document.getElementById('family-list').addEventListener('click', (e) => {
      const button = e.target.closest('[data-member-action]');
      if (!button) return;
      const { memberAction, memberId } = button.dataset;
      if (memberAction === 'edit') Family.openForm(memberId);
      if (memberAction === 'delete') Family.deleteMember(memberId);
      if (memberAction === 'book') App.goBookingFor(memberId);
    });
  },

  /* -------------------------------------------------------------------
   * DỮ LIỆU
   * ----------------------------------------------------------------- */

  /** Tải danh sách thành viên từ máy chủ */
  async load() {
    Family.members = await Api.request('GET', '/api/family');
    Family.afterChange();
  },

  /** Lấy chủ tài khoản */
  getOwner() {
    return Family.members.find((m) => m.isOwner);
  },

  /** Tìm thành viên theo id */
  getById(id) {
    return Family.members.find((m) => m.id === id);
  },

  /** Thông tin tính toán của 1 thành viên: tuổi, nhóm tuổi, BMI */
  describe(member) {
    const age = Utils.calcAge(member.dob);
    return {
      age,
      ageText: Utils.describeAge(member.dob),
      group: Utils.getAgeGroup(age),
      bmi: Utils.calcBMI(member.height, member.weight, age),
    };
  },

  /** Danh sách tên bệnh nền (cả bệnh chọn sẵn và bệnh tự nhập) */
  conditionNames(member) {
    const preset = (member.diseases || []).map((id) => DISEASE_INDEX[id]?.name).filter(Boolean);
    return [...preset, ...(member.customDiseases || [])];
  },

  /** Gọi sau mỗi lần dữ liệu thay đổi: vẽ lại giao diện liên quan */
  afterChange() {
    Family.renderList();
    App.refreshPatientSelects();
    App.renderHomeFamily();
  },

  /* -------------------------------------------------------------------
   * HIỂN THỊ DANH SÁCH THẺ THÀNH VIÊN
   * ----------------------------------------------------------------- */
  renderList() {
    const container = document.getElementById('family-list');
    container.innerHTML = Family.members.map((member) => Family.cardHTML(member)).join('');
  },

  /** Tạo HTML của 1 thẻ thành viên */
  cardHTML(member) {
    const info = Family.describe(member);
    const esc = Utils.escapeHTML;
    const conditions = Family.conditionNames(member);

    // Ô BMI: hiển thị chỉ số + nhãn màu theo mức độ
    const bmiHTML = info.bmi
      ? `<strong>${info.bmi.value}</strong> <span class="tag tag--${info.bmi.level}">${esc(info.bmi.label.split(' – ')[0])}</span>`
      : '<strong class="muted">Chưa có</strong>';

    // Danh sách chip bệnh nền
    const chipsHTML = conditions.length
      ? `<div class="chip-list">${conditions.map((c) => `<span class="chip chip--static">${esc(c)}</span>`).join('')}</div>`
      : '<p class="muted">Chưa ghi nhận bệnh nền</p>';

    // Ô lưu ý đặc biệt (nếu có)
    const notesHTML = member.notes
      ? `<p class="member-notes">${Utils.icon('alert')}<span>${esc(member.notes)}</span></p>`
      : '';

    return `
      <article class="member-card member-card--${info.group.key}">
        <div class="member-card__head">
          <div class="avatar avatar--${info.group.key}">${esc(Utils.initials(member.fullName))}</div>
          <div>
            <h3 class="member-card__name">${esc(member.fullName)}</h3>
            <p class="member-card__relation">${esc(member.relation)}${member.gender ? ` · ${esc(member.gender)}` : ''}</p>
          </div>
        </div>
        <div class="member-stats">
          <div class="member-stat">
            <small>Tuổi</small>
            <strong>${esc(info.ageText)}</strong> <span class="tag tag--${info.group.key}">${esc(info.group.label)}</span>
          </div>
          <div class="member-stat">
            <small>BMI${member.height && member.weight ? ` (${esc(member.height)}cm · ${esc(member.weight)}kg)` : ''}</small>
            ${bmiHTML}
          </div>
        </div>
        ${chipsHTML}
        ${notesHTML}
        <div class="member-card__actions">
          <button type="button" class="btn btn-soft btn-sm" data-member-action="edit" data-member-id="${esc(member.id)}">${Utils.icon('edit')} ${member.isOwner ? 'Cập nhật sức khỏe' : 'Sửa'}</button>
          <button type="button" class="btn btn-soft btn-sm" data-member-action="book" data-member-id="${esc(member.id)}">${Utils.icon('calendar')} Đặt khám</button>
          ${member.isOwner ? '' : `<button type="button" class="btn btn-outline-danger btn-sm" data-member-action="delete" data-member-id="${esc(member.id)}" aria-label="Xóa ${esc(member.fullName)}">${Utils.icon('trash')}</button>`}
        </div>
      </article>`;
  },

  /* -------------------------------------------------------------------
   * MODAL THÊM / SỬA THÀNH VIÊN
   * ----------------------------------------------------------------- */

  /** Mở form; truyền memberId để sửa, bỏ trống để thêm mới */
  openForm(memberId = null) {
    const form = document.getElementById('member-form');
    form.reset();
    UI.hideFormAlert(form);
    form.querySelectorAll('.form-group').forEach((g) => g.classList.remove('has-error'));
    form.querySelectorAll('.field-error').forEach((el) => { el.textContent = ''; });

    const member = memberId ? Family.getById(memberId) : null;
    const isOwner = Boolean(member?.isOwner);

    // Điền dữ liệu có sẵn (khi sửa)
    document.getElementById('member-id').value = member?.id || '';
    document.getElementById('m-fullname').value = member?.fullName || '';
    document.getElementById('m-gender').value = member?.gender || '';
    document.getElementById('m-dob').value = member?.dob || '';
    document.getElementById('m-height').value = member?.height || '';
    document.getElementById('m-weight').value = member?.weight || '';
    document.getElementById('m-bhyt').value = member?.bhyt || '';
    document.getElementById('m-notes').value = member?.notes || '';

    // Ô "Mối quan hệ": chủ tài khoản có giá trị riêng không nằm trong danh sách
    const relationSelect = document.getElementById('m-relation');
    relationSelect.querySelector('option[data-owner]')?.remove();
    if (isOwner) {
      relationSelect.insertAdjacentHTML('beforeend', '<option value="Chủ tài khoản" data-owner>Chủ tài khoản</option>');
    }
    relationSelect.value = member?.relation || '';

    // Chủ tài khoản: khóa họ tên, ngày sinh, quan hệ (lấy theo thông tin đăng ký)
    ['m-fullname', 'm-dob', 'm-relation'].forEach((id) => { document.getElementById(id).disabled = isOwner; });

    // Nạp trạng thái bệnh nền vào bản nháp
    Family.draft.diseases = new Set(member?.diseases || []);
    Family.draft.customDiseases = [...(member?.customDiseases || [])];

    // Tiêu đề modal
    document.getElementById('member-modal-title').textContent = member
      ? (isOwner ? 'Cập nhật hồ sơ sức khỏe của bạn' : `Sửa hồ sơ: ${member.fullName}`)
      : 'Thêm thành viên gia đình';

    // Đóng bảng bệnh nền, vẽ lại các phần tự tính
    Family.toggleDiseasePanel(false);
    document.getElementById('m-disease-search').value = '';
    Family.updateComputed();
    Family.renderDiseaseChips();

    UI.openModal('member-modal');
  },

  /** Tự tính tuổi, nhóm tuổi và BMI ngay khi nhập */
  updateComputed() {
    const dob = document.getElementById('m-dob').value;
    const height = document.getElementById('m-height').value;
    const weight = document.getElementById('m-weight').value;
    const ageBox = document.getElementById('m-age-info');
    const bmiBox = document.getElementById('m-bmi-info');
    const esc = Utils.escapeHTML;

    // Tuổi & nhóm tuổi
    let age = null;
    if (dob && dob <= Utils.todayISO()) {
      age = Utils.calcAge(dob);
      const group = Utils.getAgeGroup(age);
      ageBox.innerHTML = `Tuổi: <strong>${esc(Utils.describeAge(dob))}</strong>
        <span class="tag tag--${group.key}">Nhóm: ${esc(group.label)}</span>
        <span>– danh sách bệnh nền nhóm này được gợi ý trước.</span>`;
    } else {
      ageBox.textContent = 'Nhập ngày sinh để hệ thống tự tính tuổi và nhóm tuổi.';
    }

    // BMI
    const bmi = Utils.calcBMI(height, weight, age);
    bmiBox.innerHTML = bmi
      ? `Chỉ số BMI: <strong>${bmi.value}</strong> <span class="tag tag--${bmi.level}">${esc(bmi.label)}</span>`
      : 'Nhập chiều cao và cân nặng để tính chỉ số BMI.';

    // Nếu bảng bệnh nền đang mở -> cập nhật nhóm được gợi ý theo tuổi mới
    if (!document.getElementById('m-disease-panel').hidden) Family.renderDiseaseGroups();
  },

  /** Mở / đóng bảng chọn bệnh nền (force = true/false để ép trạng thái) */
  toggleDiseasePanel(force) {
    const panel = document.getElementById('m-disease-panel');
    const toggle = document.getElementById('m-disease-toggle');
    const open = typeof force === 'boolean' ? force : panel.hidden;
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.innerHTML = open
      ? `${Utils.icon('check')} Xong – đóng danh sách`
      : `${Utils.icon('plus')} Thêm bệnh nền`;
    if (open) Family.renderDiseaseGroups();
  },

  /** Vẽ các nhóm bệnh nền dạng checkbox; nhóm khớp tuổi được mở sẵn và xếp lên đầu */
  renderDiseaseGroups() {
    const dob = document.getElementById('m-dob').value;
    const suggestedKey = dob ? Utils.getAgeGroup(Utils.calcAge(dob)).key : null;
    const esc = Utils.escapeHTML;

    const groupKeys = Object.keys(CHRONIC_DISEASES).sort((a, b) => (a === suggestedKey ? -1 : b === suggestedKey ? 1 : 0));

    document.getElementById('m-disease-groups').innerHTML = groupKeys.map((key) => {
      const group = CHRONIC_DISEASES[key];
      const suggested = key === suggestedKey;
      const items = group.items.map((item) => `
        <label class="checkbox-line" data-disease-name="${esc(Utils.normalize(item.name))}">
          <input type="checkbox" name="m-disease" value="${esc(item.id)}" ${Family.draft.diseases.has(item.id) ? 'checked' : ''}>
          <span>${esc(item.name)}</span>
        </label>`).join('');
      return `
        <details class="disease-group ${suggested ? 'disease-group--suggested' : ''}" ${suggested || !suggestedKey ? 'open' : ''}>
          <summary>
            <span>${esc(group.label)} <small>(${esc(group.hint)})</small></span>
            ${suggested ? '<span class="tag">Gợi ý theo tuổi</span>' : ''}
          </summary>
          <div class="disease-group__items">${items}</div>
        </details>`;
    }).join('');

    // Giữ bộ lọc tìm kiếm nếu đang gõ dở
    Family.filterDiseases(document.getElementById('m-disease-search').value);
  },

  /** Lọc danh sách bệnh nền theo từ khóa (không phân biệt dấu) */
  filterDiseases(keyword) {
    const term = Utils.normalize(keyword.trim());
    document.querySelectorAll('#m-disease-groups .disease-group').forEach((group) => {
      let visibleCount = 0;
      group.querySelectorAll('[data-disease-name]').forEach((line) => {
        const match = !term || line.dataset.diseaseName.includes(term);
        line.hidden = !match;
        if (match) visibleCount += 1;
      });
      group.hidden = visibleCount === 0;
      if (term && visibleCount > 0) group.open = true;
    });
  },

  /** Thêm một bệnh tự nhập vào danh sách */
  addCustomDisease() {
    const input = document.getElementById('m-disease-custom');
    const name = input.value.trim().replace(/\s+/g, ' ');
    if (!name) {
      input.focus();
      return;
    }
    const exists = Family.draft.customDiseases.some((d) => Utils.normalize(d) === Utils.normalize(name))
      || [...Family.draft.diseases].some((id) => Utils.normalize(DISEASE_INDEX[id].name) === Utils.normalize(name));
    if (exists) {
      UI.toast('Bệnh này đã có trong danh sách', 'info');
    } else {
      Family.draft.customDiseases.push(name);
      Family.renderDiseaseChips();
    }
    input.value = '';
    input.focus();
  },

  /** Vẽ các chip bệnh nền đã chọn (có nút × để gỡ) */
  renderDiseaseChips() {
    const esc = Utils.escapeHTML;
    const presetChips = [...Family.draft.diseases].map((id) => `
      <span class="chip">${esc(DISEASE_INDEX[id].name)}
        <button type="button" data-remove-disease="${esc(id)}" data-kind="preset" aria-label="Bỏ ${esc(DISEASE_INDEX[id].name)}">${Utils.icon('x')}</button>
      </span>`);
    const customChips = Family.draft.customDiseases.map((name) => `
      <span class="chip chip--custom">${esc(name)}
        <button type="button" data-remove-disease="${esc(name)}" data-kind="custom" aria-label="Bỏ ${esc(name)}">${Utils.icon('x')}</button>
      </span>`);
    document.getElementById('m-disease-chips').innerHTML = [...presetChips, ...customChips].join('');
  },

  /** Kiểm tra dữ liệu form thành viên, trả về true nếu hợp lệ */
  validateForm() {
    const isOwner = document.getElementById('m-fullname').disabled;
    const errors = {};
    const fullName = document.getElementById('m-fullname').value.trim();
    const relation = document.getElementById('m-relation').value;
    const dob = document.getElementById('m-dob').value;
    const height = document.getElementById('m-height').value;
    const weight = document.getElementById('m-weight').value;
    const bhyt = document.getElementById('m-bhyt').value;

    if (!isOwner) {
      if (!fullName) errors['m-fullname'] = 'Vui lòng nhập họ và tên';
      else if (!/^[\p{L}\s]+$/u.test(fullName)) errors['m-fullname'] = 'Họ tên chỉ gồm chữ cái và khoảng trắng';
      if (!relation) errors['m-relation'] = 'Vui lòng chọn mối quan hệ';
      if (!dob) errors['m-dob'] = 'Vui lòng chọn ngày sinh';
      else if (dob > Utils.todayISO()) errors['m-dob'] = 'Ngày sinh không được ở tương lai';
      else if (Utils.calcAge(dob) > 120) errors['m-dob'] = 'Ngày sinh không hợp lệ';
    }
    if (height && (Number(height) < 30 || Number(height) > 250)) errors['m-height'] = 'Chiều cao từ 30 đến 250 cm';
    if (weight && (Number(weight) < 1 || Number(weight) > 300)) errors['m-weight'] = 'Cân nặng từ 1 đến 300 kg';
    const bhytError = Auth.validateBHYT(bhyt, false);
    if (bhytError) errors['m-bhyt'] = bhytError;

    // Hiển thị lỗi lên từng ô
    ['m-fullname', 'm-relation', 'm-dob', 'm-height', 'm-weight', 'm-bhyt'].forEach((id) => {
      Auth.setFieldError(id, errors[id] || '');
    });
    const firstError = Object.keys(errors)[0];
    if (firstError) document.getElementById(firstError).focus();
    return !firstError;
  },

  /** Lưu thành viên (thêm mới hoặc cập nhật) */
  async handleSubmit(event) {
    event.preventDefault();
    const form = event.target;
    if (!Family.validateForm()) return;

    const memberId = document.getElementById('member-id').value;
    const payload = {
      fullName: document.getElementById('m-fullname').value.trim().replace(/\s+/g, ' '),
      relation: document.getElementById('m-relation').value,
      gender: document.getElementById('m-gender').value,
      dob: document.getElementById('m-dob').value,
      height: document.getElementById('m-height').value,
      weight: document.getElementById('m-weight').value,
      bhyt: document.getElementById('m-bhyt').value,
      diseases: [...Family.draft.diseases],
      customDiseases: Family.draft.customDiseases,
      notes: document.getElementById('m-notes').value,
    };

    const submitButton = document.getElementById('member-submit');
    UI.setLoading(submitButton, true);
    try {
      if (memberId) {
        const updated = await Api.request('PUT', `/api/family/${memberId}`, payload);
        Family.members = Family.members.map((m) => (m.id === memberId ? updated : m));
        UI.toast(`Đã cập nhật hồ sơ ${updated.fullName}`, 'success');
      } else {
        const created = await Api.request('POST', '/api/family', payload);
        Family.members.push(created);
        UI.toast(`Đã thêm ${created.fullName} vào hồ sơ gia đình`, 'success');
      }
      Family.afterChange();
      UI.closeModal('member-modal');
    } catch (error) {
      UI.showFormAlert(form, error.message);
    } finally {
      UI.setLoading(submitButton, false);
    }
  },

  /** Xóa thành viên (có hộp xác nhận) */
  async deleteMember(memberId) {
    const member = Family.getById(memberId);
    if (!member) return;
    const agreed = await UI.confirm(`Xóa hồ sơ của "${member.fullName}"? Thông tin bệnh nền và lưu ý của người này sẽ bị xóa.`);
    if (!agreed) return;
    try {
      await Api.request('DELETE', `/api/family/${memberId}`);
      Family.members = Family.members.filter((m) => m.id !== memberId);
      Family.afterChange();
      UI.toast(`Đã xóa hồ sơ ${member.fullName}`, 'success');
    } catch (error) {
      UI.toast(error.message, 'error');
    }
  },
};
