/* =====================================================================
 * FILE: js/data.js
 * MỤC ĐÍCH:
 *   1. Chứa toàn bộ DỮ LIỆU TĨNH của hệ thống (chuyên khoa, bác sĩ, khung giờ,
 *      danh mục bệnh nền, hướng dẫn sơ cứu...).
 *   2. Chứa các HÀM TIỆN ÍCH dùng chung (tính tuổi, tính BMI, định dạng ngày...).
 *   3. Chứa LỚP GIAO TIẾP MÁY CHỦ (Api) + logic nghiệp vụ (MockServer) – dùng chung cho
 *      trình duyệt (lưu localStorage) và server.js (lưu file data/database.json).
 * LƯU Ý: File này phải được nạp ĐẦU TIÊN vì các file JS khác dùng dữ liệu ở đây.
 * ===================================================================== */
'use strict';

/* ---------------------------------------------------------------------
 * 1. CẤU HÌNH HỆ THỐNG
 * ------------------------------------------------------------------- */

/** Cấu hình kết nối máy chủ (backend) */
const API_CONFIG = {
  // Địa chỉ gốc của máy chủ thật; để trống = cùng địa chỉ với trang web (chạy bằng server.js)
  BASE_URL: '',
  // 'auto' = tự dò: nếu trang được mở qua server.js (có /api/health) thì lưu vào FILE trên máy chủ,
  //          nếu mở trực tiếp file index.html thì lưu trong trình duyệt (localStorage)
  // true   = luôn gọi máy chủ thật; false = luôn lưu trong trình duyệt
  USE_REAL_SERVER: 'auto',
  // Độ trễ giả lập (mili giây) để mô phỏng thời gian chờ mạng thật
  MOCK_LATENCY_MS: 350,
};

/** Tên các khóa dùng trong localStorage (gom một chỗ để dễ quản lý) */
const STORAGE_KEYS = {
  USERS: 'antam_users',            // Danh sách tài khoản
  USER_DATA_PREFIX: 'antam_data_', // Dữ liệu riêng của từng tài khoản (gia đình, lịch hẹn, lịch sử khám)
};

/** Thông tin bệnh viện (hiển thị trên phiếu hẹn) */
const HOSPITAL_INFO = {
  name: 'Bệnh viện Đa khoa An Tâm',
  address: '123 Đường Sức Khỏe, Phường An Bình, TP. Hồ Chí Minh',
  hotline: '1900 1234',
};

/* ---------------------------------------------------------------------
 * 2. DỮ LIỆU CHUYÊN KHOA & BÁC SĨ
 * ------------------------------------------------------------------- */

/** Danh sách chuyên khoa: id dùng nội bộ, name hiển thị, room là vị trí phòng khám */
const SPECIALTIES = [
  { id: 'noi', name: 'Nội tổng quát', room: 'Phòng 101 – Tầng 1, Khu A' },
  { id: 'ngoai', name: 'Ngoại tổng quát', room: 'Phòng 105 – Tầng 1, Khu A' },
  { id: 'nhi', name: 'Nhi khoa', room: 'Phòng 201 – Tầng 2, Khu B' },
  { id: 'san', name: 'Sản phụ khoa', room: 'Phòng 210 – Tầng 2, Khu B' },
  { id: 'timmach', name: 'Tim mạch', room: 'Phòng 301 – Tầng 3, Khu A' },
  { id: 'tmh', name: 'Tai Mũi Họng', room: 'Phòng 112 – Tầng 1, Khu C' },
  { id: 'dalieu', name: 'Da liễu', room: 'Phòng 115 – Tầng 1, Khu C' },
  { id: 'thankinh', name: 'Thần kinh', room: 'Phòng 305 – Tầng 3, Khu A' },
  { id: 'cxk', name: 'Cơ xương khớp', room: 'Phòng 220 – Tầng 2, Khu C' },
  { id: 'mat', name: 'Mắt', room: 'Phòng 118 – Tầng 1, Khu C' },
];

/**
 * Danh sách bác sĩ.
 * - workDays: các thứ trong tuần có lịch khám (0 = Chủ nhật, 1 = Thứ hai ... 6 = Thứ bảy)
 * - fee: phí khám dịch vụ tại viện; teleFee: phí tư vấn từ xa
 * - featured: true = hiển thị ở mục "Bác sĩ nổi bật" trên trang chủ
 */
const DOCTORS = [
  { id: 'dr-noi-1', specialty: 'noi', title: 'PGS.TS.BS', name: 'Trần Văn Minh', experience: 25, fee: 350000, teleFee: 200000, workDays: [1, 2, 3, 4, 5], featured: true },
  { id: 'dr-noi-2', specialty: 'noi', title: 'ThS.BS', name: 'Lê Thị Thu Hà', experience: 12, fee: 250000, teleFee: 150000, workDays: [1, 3, 5, 6], featured: false },
  { id: 'dr-ngoai-1', specialty: 'ngoai', title: 'TS.BS', name: 'Phạm Quốc Hùng', experience: 20, fee: 300000, teleFee: 180000, workDays: [1, 2, 4, 6], featured: false },
  { id: 'dr-ngoai-2', specialty: 'ngoai', title: 'BSCKII', name: 'Đỗ Văn Nam', experience: 18, fee: 280000, teleFee: 170000, workDays: [2, 3, 5], featured: false },
  { id: 'dr-nhi-1', specialty: 'nhi', title: 'ThS.BSNT', name: 'Nguyễn Thị Lan Anh', experience: 10, fee: 250000, teleFee: 150000, workDays: [1, 2, 3, 4, 5, 6], featured: true },
  { id: 'dr-nhi-2', specialty: 'nhi', title: 'BSCKI', name: 'Vũ Minh Khoa', experience: 9, fee: 220000, teleFee: 130000, workDays: [1, 3, 5], featured: false },
  { id: 'dr-san-1', specialty: 'san', title: 'TS.BS', name: 'Hoàng Thị Mai', experience: 22, fee: 320000, teleFee: 190000, workDays: [1, 2, 4, 5], featured: true },
  { id: 'dr-san-2', specialty: 'san', title: 'ThS.BS', name: 'Bùi Thị Hạnh', experience: 11, fee: 250000, teleFee: 150000, workDays: [2, 3, 6], featured: false },
  { id: 'dr-tm-1', specialty: 'timmach', title: 'PGS.TS.BS', name: 'Ngô Đức Thắng', experience: 28, fee: 400000, teleFee: 250000, workDays: [1, 3, 5], featured: true },
  { id: 'dr-tm-2', specialty: 'timmach', title: 'ThS.BS', name: 'Đặng Thu Trang', experience: 13, fee: 280000, teleFee: 170000, workDays: [2, 4, 6], featured: false },
  { id: 'dr-tmh-1', specialty: 'tmh', title: 'BSCKII', name: 'Phan Văn Tài', experience: 19, fee: 250000, teleFee: 150000, workDays: [1, 2, 3, 4, 5], featured: false },
  { id: 'dr-dl-1', specialty: 'dalieu', title: 'ThS.BS', name: 'Trịnh Ngọc Ánh', experience: 8, fee: 220000, teleFee: 130000, workDays: [2, 4, 6], featured: false },
  { id: 'dr-tk-1', specialty: 'thankinh', title: 'TS.BS', name: 'Lý Hoàng Long', experience: 21, fee: 350000, teleFee: 200000, workDays: [1, 2, 4, 5], featured: true },
  { id: 'dr-cxk-1', specialty: 'cxk', title: 'BSCKI', name: 'Mai Thanh Sơn', experience: 14, fee: 260000, teleFee: 160000, workDays: [1, 3, 5, 6], featured: false },
  { id: 'dr-mat-1', specialty: 'mat', title: 'ThS.BS', name: 'Cao Thị Ngọc', experience: 12, fee: 230000, teleFee: 140000, workDays: [1, 2, 3, 4, 5], featured: false },
];

/** Các khung giờ khám trong ngày (dùng cho khám tại viện, tái khám, tư vấn từ xa) */
const TIME_SLOTS = {
  morning: ['07:30', '08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00'],
  afternoon: ['13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30'],
};

/** Khung thời gian cho dịch vụ tại nhà (bác sĩ / điều dưỡng đến trong khoảng giờ này) */
const HOME_TIME_WINDOWS = [
  { id: 'morning', label: 'Buổi sáng (07:00 – 11:00)', start: '07:00' },
  { id: 'afternoon', label: 'Buổi chiều (13:00 – 17:00)', start: '13:00' },
  { id: 'evening', label: 'Buổi tối (18:00 – 20:00)', start: '18:00' },
];

/** Phí cơ bản khi bác sĩ đến khám tại nhà (chưa gồm dịch vụ cộng thêm) */
const HOME_VISIT_BASE_FEE = 300000;

/** Các dịch vụ cộng thêm khi đặt KHÁM TẠI NHÀ */
const HOME_VISIT_SERVICES = [
  { id: 'hv-general', name: 'Khám sức khỏe tổng quát', price: 0, note: 'Đã gồm trong phí cơ bản' },
  { id: 'hv-blood', name: 'Lấy mẫu xét nghiệm máu (công thức máu, đường huyết, mỡ máu, chức năng gan – thận)', price: 450000 },
  { id: 'hv-urine', name: 'Lấy mẫu xét nghiệm nước tiểu', price: 120000 },
  { id: 'hv-ecg', name: 'Đo điện tim (ECG) tại nhà', price: 200000 },
  { id: 'hv-covid', name: 'Test nhanh cúm A/B, COVID-19', price: 250000 },
  { id: 'hv-nutrition', name: 'Tư vấn dinh dưỡng – chế độ ăn bệnh lý', price: 150000 },
];

/** Các dịch vụ CHĂM SÓC TẠI NHÀ do điều dưỡng thực hiện */
const HOME_CARE_SERVICES = [
  { id: 'hc-dressing', name: 'Thay băng vết thương', price: 150000, requiresPrescription: false, desc: 'Điều dưỡng vệ sinh, sát khuẩn và thay băng vết thương, vết mổ.' },
  { id: 'hc-stitches', name: 'Cắt chỉ vết mổ / vết khâu', price: 150000, requiresPrescription: false, desc: 'Cắt chỉ khi vết thương đã liền theo hẹn của bác sĩ phẫu thuật.' },
  { id: 'hc-iv', name: 'Truyền dịch tại nhà', price: 350000, requiresPrescription: true, desc: 'Chỉ thực hiện khi có chỉ định/đơn của bác sĩ. Điều dưỡng theo dõi suốt quá trình truyền.' },
  { id: 'hc-injection', name: 'Tiêm thuốc theo đơn', price: 100000, requiresPrescription: true, desc: 'Tiêm bắp, tiêm dưới da, tiêm tĩnh mạch theo đơn thuốc của bác sĩ.' },
  { id: 'hc-physio', name: 'Vật lý trị liệu – Phục hồi chức năng', price: 350000, requiresPrescription: false, desc: 'Kỹ thuật viên tập vận động, phục hồi sau tai biến, chấn thương, thoái hóa khớp (60 phút/buổi).' },
  { id: 'hc-catheter', name: 'Đặt / thay ống thông (sonde dạ dày, sonde tiểu)', price: 300000, requiresPrescription: true, desc: 'Thực hiện theo chỉ định của bác sĩ, đảm bảo vô khuẩn.' },
  { id: 'hc-elderly', name: 'Chăm sóc người cao tuổi (ca 4 giờ)', price: 500000, requiresPrescription: false, desc: 'Theo dõi dấu hiệu sinh tồn, hỗ trợ ăn uống, vệ sinh cá nhân, nhắc uống thuốc.' },
];

/** Các loại lịch hẹn và thông tin hiển thị tương ứng */
const APPOINTMENT_TYPES = {
  hospital: { label: 'Khám tại bệnh viện', icon: 'hospital', tone: 'teal' },
  revisit: { label: 'Tái khám', icon: 'repeat', tone: 'blue' },
  tele: { label: 'Tư vấn từ xa', icon: 'video', tone: 'purple' },
  homevisit: { label: 'Khám tại nhà', icon: 'home-plus', tone: 'orange' },
  homecare: { label: 'Chăm sóc tại nhà', icon: 'home-heart', tone: 'pink' },
};

/** Danh sách mối quan hệ gia đình */
const RELATIONSHIPS = [
  'Bố', 'Mẹ', 'Vợ', 'Chồng', 'Con trai', 'Con gái',
  'Ông nội', 'Bà nội', 'Ông ngoại', 'Bà ngoại',
  'Anh', 'Chị', 'Em', 'Cháu', 'Khác',
];

/* ---------------------------------------------------------------------
 * 3. DANH MỤC BỆNH NỀN PHỔ BIẾN TẠI VIỆT NAM (chia theo nhóm tuổi)
 *    - tags: "nhãn" dùng để module Cấp cứu tra ra hướng dẫn sơ cứu phù hợp
 * ------------------------------------------------------------------- */
const CHRONIC_DISEASES = {
  child: {
    label: 'Nhóm Trẻ em',
    hint: 'Dưới 16 tuổi',
    items: [
      { id: 'c-asthma', name: 'Hen phế quản (suyễn)', tags: ['asthma'] },
      { id: 'c-atopic', name: 'Viêm da cơ địa', tags: [] },
      { id: 'c-chd', name: 'Tim bẩm sinh', tags: ['congenital_heart'] },
      { id: 'c-epilepsy', name: 'Động kinh', tags: ['seizure'] },
      { id: 'c-febrile', name: 'Tiền sử sốt cao co giật', tags: ['seizure', 'child_fever'] },
      { id: 'c-milk', name: 'Dị ứng đạm sữa bò', tags: ['allergy'] },
      { id: 'c-drug', name: 'Dị ứng thuốc', tags: ['allergy'] },
      { id: 'c-g6pd', name: 'Thiếu men G6PD', tags: ['g6pd'] },
      { id: 'c-rhinitis', name: 'Viêm mũi dị ứng', tags: [] },
      { id: 'c-thal', name: 'Tan máu bẩm sinh (Thalassemia)', tags: [] },
      { id: 'c-t1d', name: 'Đái tháo đường tuýp 1', tags: ['diabetes'] },
      { id: 'c-malnutrition', name: 'Suy dinh dưỡng', tags: [] },
    ],
  },
  adult: {
    label: 'Nhóm Người lớn',
    hint: 'Từ 16 đến 59 tuổi',
    items: [
      { id: 'a-htn', name: 'Tăng huyết áp', tags: ['hypertension'] },
      { id: 'a-t2d', name: 'Đái tháo đường (Tiểu đường) tuýp 2', tags: ['diabetes'] },
      { id: 'a-lipid', name: 'Rối loạn mỡ máu', tags: ['cardiac'] },
      { id: 'a-ulcer', name: 'Viêm loét dạ dày – tá tràng', tags: ['gi_bleed'] },
      { id: 'a-hep', name: 'Viêm gan B / C', tags: ['liver'] },
      { id: 'a-gout', name: 'Gout (Gút)', tags: [] },
      { id: 'a-disc', name: 'Thoát vị đĩa đệm', tags: [] },
      { id: 'a-asthma', name: 'Hen phế quản người lớn', tags: ['asthma'] },
      { id: 'a-thyroid', name: 'Bệnh tuyến giáp (cường giáp / suy giáp)', tags: [] },
      { id: 'a-epilepsy', name: 'Động kinh', tags: ['seizure'] },
      { id: 'a-drug', name: 'Dị ứng thuốc / thức ăn', tags: ['allergy'] },
      { id: 'a-anticoag', name: 'Đang dùng thuốc chống đông máu', tags: ['anticoagulant'] },
    ],
  },
  elderly: {
    label: 'Nhóm Người cao tuổi',
    hint: 'Từ 60 tuổi trở lên',
    items: [
      { id: 'e-cad', name: 'Bệnh mạch vành / Suy tim', tags: ['cardiac', 'heart_failure'] },
      { id: 'e-copd', name: 'Bệnh phổi tắc nghẽn mạn tính (COPD)', tags: ['copd'] },
      { id: 'e-stroke', name: 'Tai biến mạch máu não (Đột quỵ cũ)', tags: ['stroke'] },
      { id: 'e-osteo', name: 'Loãng xương', tags: ['fall'] },
      { id: 'e-dementia', name: 'Sa sút trí tuệ (Alzheimer)', tags: ['dementia'] },
      { id: 'e-ckd', name: 'Suy thận mạn', tags: ['kidney'] },
      { id: 'e-parkinson', name: 'Parkinson', tags: ['fall'] },
      { id: 'e-afib', name: 'Rung nhĩ / Rối loạn nhịp tim', tags: ['cardiac'] },
      { id: 'e-bph', name: 'Phì đại tiền liệt tuyến', tags: [] },
      { id: 'e-oa', name: 'Thoái hóa khớp gối / cột sống', tags: ['fall'] },
    ],
  },
};

/** Bảng tra nhanh bệnh nền theo id: { 'a-htn': {id, name, tags, group} , ... } */
const DISEASE_INDEX = Object.entries(CHRONIC_DISEASES).reduce((index, [groupKey, group]) => {
  group.items.forEach((item) => { index[item.id] = { ...item, group: groupKey }; });
  return index;
}, {});

/**
 * Từ khóa trong ô "Lưu ý đặc biệt" / "bệnh tự nhập" -> nhãn sơ cứu.
 * Giúp hệ thống hiểu cả những gì người dùng tự gõ (ví dụ: "Dị ứng Penicillin").
 */
const NOTE_KEYWORDS = [
  { tag: 'allergy', keywords: ['dị ứng', 'penicillin', 'phản vệ', 'amoxicillin', 'hải sản', 'đậu phộng'] },
  { tag: 'anticoagulant', keywords: ['chống đông', 'warfarin', 'sintrom', 'xarelto', 'rivaroxaban', 'apixaban', 'eliquis', 'pradaxa', 'dabigatran'] },
  { tag: 'hearing', keywords: ['khó nghe', 'nghe kém', 'điếc', 'máy trợ thính'] },
  { tag: 'hypertension', keywords: ['huyết áp cao', 'tăng huyết áp', 'cao huyết áp'] },
  { tag: 'cardiac', keywords: ['tim mạch', 'mạch vành', 'stent', 'máy tạo nhịp', 'nhồi máu cơ tim'] },
  { tag: 'diabetes', keywords: ['tiểu đường', 'đái tháo đường', 'insulin'] },
  { tag: 'asthma', keywords: ['hen', 'suyễn'] },
  { tag: 'seizure', keywords: ['động kinh', 'co giật'] },
  { tag: 'stroke', keywords: ['đột quỵ', 'tai biến'] },
  { tag: 'copd', keywords: ['copd', 'phổi tắc nghẽn', 'thở oxy'] },
  { tag: 'kidney', keywords: ['suy thận', 'chạy thận', 'lọc máu'] },
  { tag: 'dementia', keywords: ['alzheimer', 'sa sút trí tuệ', 'lú lẫn', 'trí nhớ kém'] },
  { tag: 'pregnancy', keywords: ['mang thai', 'có thai', 'có bầu', 'mang bầu'] },
  { tag: 'g6pd', keywords: ['g6pd'] },
];

/* ---------------------------------------------------------------------
 * 4. HƯỚNG DẪN SƠ CỨU CÁ NHÂN HÓA (theo nhãn bệnh nền)
 *    - level: 'danger' (nguy hiểm, viền đỏ) | 'warning' (cảnh báo, viền cam) | 'info'
 *    - signs: dấu hiệu nhận biết; steps: các bước làm; donts: những điều KHÔNG được làm
 * ------------------------------------------------------------------- */

/** Thứ tự ưu tiên hiển thị các hướng dẫn (nguy hiểm nhất lên đầu) */
const FIRST_AID_PRIORITY = [
  'allergy', 'cardiac', 'heart_failure', 'hypertension', 'stroke', 'asthma', 'copd',
  'seizure', 'child_fever', 'congenital_heart', 'diabetes', 'gi_bleed', 'anticoagulant',
  'fall', 'kidney', 'liver', 'g6pd', 'pregnancy', 'dementia', 'hearing',
];

const FIRST_AID_GUIDES = {
  hypertension: {
    title: 'Tăng huyết áp – Xử trí cơn tăng huyết áp',
    level: 'danger',
    signs: 'Đau đầu dữ dội, chóng mặt, nhìn mờ, buồn nôn, đau ngực, khó thở.',
    steps: [
      'Cho người bệnh nằm nghỉ, kê gối để ĐẦU CAO KHOẢNG 30 ĐỘ (hoặc ngồi tựa lưng) ở nơi yên tĩnh, thoáng khí.',
      'Nới lỏng quần áo, cổ áo, thắt lưng. Trấn an để người bệnh bình tĩnh, hít thở chậm và sâu.',
      'Đo huyết áp và nhịp mạch (nếu có máy). Ghi lại chỉ số và giờ đo để báo cho nhân viên 115.',
      'Chuẩn bị sẵn đơn thuốc / hộp thuốc huyết áp đang dùng để đưa cho nhân viên y tế.',
      'Theo dõi dấu hiệu đột quỵ (méo miệng, yếu tay chân, nói ngọng) và đau ngực – báo ngay cho 115 nếu xuất hiện.',
    ],
    donts: [
      'KHÔNG tự ý cho ngậm thuốc hạ áp dưới lưỡi (ví dụ Nifedipin / Adalat) khi chưa có chỉ định – huyết áp tụt quá nhanh có thể gây thiếu máu não, nhồi máu cơ tim.',
      'KHÔNG tự uống thêm liều thuốc huyết áp ngoài đơn của bác sĩ.',
      'KHÔNG cạo gió, chích máu đầu ngón tay, xoa dầu nóng.',
    ],
  },
  cardiac: {
    title: 'Bệnh tim mạch – Đau thắt ngực / nghi nhồi máu cơ tim',
    level: 'danger',
    signs: 'Đau, thắt nghẹt giữa ngực lan lên vai trái, cánh tay, hàm; vã mồ hôi; khó thở; buồn nôn.',
    steps: [
      'Cho người bệnh NGỪNG mọi hoạt động, ngồi hoặc nằm nửa ngồi tựa lưng ở tư thế thấy dễ thở nhất.',
      'Nới lỏng quần áo, giữ ấm, trấn an người bệnh.',
      'Nếu người bệnh đã được bác sĩ kê thuốc giãn mạch vành (Nitroglycerin ngậm / xịt dưới lưỡi): hỗ trợ dùng ĐÚNG liều theo đơn.',
      'Chỉ cho nhai Aspirin khi điều phối viên 115 hoặc bác sĩ hướng dẫn, và người bệnh không dị ứng Aspirin, không đang chảy máu.',
      'Theo dõi liên tục ý thức và nhịp thở. Nếu bất tỉnh và không thở bình thường → ÉP TIM NGAY (xem tab "Ngừng tim – CPR").',
    ],
    donts: [
      'KHÔNG để người bệnh tự đi lại, leo cầu thang hay tự lái xe đến viện.',
      'KHÔNG cho ăn uống.',
    ],
  },
  heart_failure: {
    title: 'Suy tim – Khó thở cấp',
    level: 'danger',
    signs: 'Khó thở tăng dần, phải ngồi dậy mới thở được, ho khạc bọt hồng, phù chân.',
    steps: [
      'Cho người bệnh NGỒI DẬY, thõng hai chân xuống giường / ghế, lưng tựa cao (giúp giảm lượng máu về tim).',
      'Mở cửa cho thoáng khí. Nếu có oxy tại nhà theo chỉ định của bác sĩ, cho thở đúng lưu lượng đã được kê.',
      'Chuẩn bị đơn thuốc (thuốc lợi tiểu, thuốc tim) để đưa nhân viên y tế.',
      'Ghi nhận: tăng cân gần đây, phù chân, số lần phải thức dậy vì khó thở – báo cho bác sĩ.',
    ],
    donts: [
      'KHÔNG để người bệnh nằm đầu thấp.',
      'KHÔNG cho uống nhiều nước, KHÔNG tự truyền dịch tại nhà.',
    ],
  },
  congenital_heart: {
    title: 'Trẻ tim bẩm sinh – Cơn tím, khó thở',
    level: 'danger',
    signs: 'Môi, đầu ngón tay tím sẫm hơn bình thường; thở nhanh; quấy khóc, lả đi.',
    steps: [
      'Giữ trẻ bình tĩnh, ôm trẻ vào lòng, tránh để trẻ khóc kéo dài.',
      'Nếu trẻ tím tái tăng lên: bế trẻ ở tư thế GẬP GỐI SÁT NGỰC (gối – ngực); trẻ lớn có thể cho ngồi xổm.',
      'Giữ ấm, nới lỏng quần áo; ghi lại thời gian bắt đầu cơn tím.',
      'Mang theo sổ khám tim mạch / kết quả siêu âm tim của trẻ.',
    ],
    donts: [
      'KHÔNG cho trẻ ăn uống khi đang khó thở, tím tái.',
      'KHÔNG tự ý cho trẻ dùng thuốc.',
    ],
  },
  asthma: {
    title: 'Hen phế quản – Xử trí cơn hen cấp',
    level: 'danger',
    signs: 'Khó thở, thở rít, khò khè, ho liên tục, nói không thành câu, co kéo lồng ngực.',
    steps: [
      'Giúp người bệnh NGỒI THẲNG, hơi cúi người về trước; trấn an, hướng dẫn thở chậm. Không để nằm.',
      'Dùng thuốc cắt cơn (bình xịt Salbutamol / Ventolin – thường màu xanh) qua buồng đệm nếu có: xịt 1 nhát mỗi 30 – 60 giây, tối đa 10 nhát.',
      'Nếu sau 10 nhát không đỡ, hoặc nặng lên bất cứ lúc nào → báo ngay cho 115. Nếu xe chưa tới sau 15 phút, lặp lại bước xịt như trên.',
      'Đưa người bệnh tránh xa tác nhân kích thích: khói thuốc, bụi, lông thú, mùi hắc, không khí lạnh.',
      'Trẻ nhỏ: cho ngồi trong lòng cha mẹ, dùng buồng đệm có mặt nạ úp kín mũi miệng.',
    ],
    donts: [
      'KHÔNG cho uống thuốc an thần, thuốc ngủ.',
      'KHÔNG xoa dầu nóng lên ngực, mũi trẻ.',
      'KHÔNG để người bệnh nằm ngửa.',
    ],
  },
  copd: {
    title: 'COPD – Đợt khó thở cấp',
    level: 'danger',
    signs: 'Khó thở tăng, ho nhiều, khạc đờm đục, môi tím, lơ mơ.',
    steps: [
      'Cho người bệnh ngồi, người hơi cúi về trước, hai tay chống lên đùi hoặc bàn (tư thế dễ thở).',
      'Hướng dẫn THỞ CHÚM MÔI: hít vào bằng mũi, thở ra thật chậm qua môi chúm.',
      'Dùng thuốc giãn phế quản dạng xịt / khí dung theo đơn đang có.',
      'Nếu đang thở oxy tại nhà: giữ ĐÚNG lưu lượng bác sĩ đã chỉ định.',
    ],
    donts: [
      'KHÔNG tự tăng lưu lượng oxy cao (có thể gây ức chế hô hấp ở người COPD).',
      'KHÔNG hút thuốc, không đun bếp than gần người bệnh.',
    ],
  },
  seizure: {
    title: 'Co giật / Động kinh – Tư thế nằm nghiêng an toàn',
    level: 'danger',
    signs: 'Mất ý thức, co cứng hoặc giật tay chân, sùi bọt mép, có thể tiểu tiện không tự chủ.',
    steps: [
      'Giữ bình tĩnh, GHI LẠI THỜI ĐIỂM bắt đầu cơn co giật.',
      'Dọn vật cứng, sắc nhọn xung quanh; kê vật mềm dưới đầu; nới lỏng cổ áo.',
      'Khi hết giật: đặt người bệnh NẰM NGHIÊNG AN TOÀN (tư thế hồi sức) để đờm dãi chảy ra ngoài, tránh sặc.',
      'Ở bên cạnh theo dõi đến khi tỉnh hoàn toàn; nói nhẹ nhàng, trấn an.',
      'Báo 115 ngay nếu: cơn kéo dài trên 5 phút, co giật liên tiếp, khó thở, bị thương, hoặc là cơn co giật lần đầu.',
    ],
    donts: [
      'KHÔNG giữ chặt hay ghì tay chân người bệnh.',
      'KHÔNG nhét bất cứ vật gì (thìa, đũa, ngón tay) vào miệng.',
      'KHÔNG cho uống nước, uống thuốc khi chưa tỉnh hẳn.',
      'KHÔNG bấm nhân trung, đổ nước vào mặt.',
    ],
  },
  child_fever: {
    title: 'Trẻ sốt cao – Hạ sốt đúng cách',
    level: 'warning',
    signs: 'Nhiệt độ ≥ 38,5°C, trẻ quấy khóc, mệt; trẻ có tiền sử co giật khi sốt.',
    steps: [
      'Đo nhiệt độ bằng nhiệt kế điện tử ở nách. Sốt khi ≥ 37,5°C; sốt cao khi ≥ 38,5°C.',
      'Cởi bớt quần áo, cho trẻ mặc đồ mỏng thoáng, để phòng thoáng mát.',
      'Lau người bằng khăn nhúng NƯỚC ẤM: lau trán, nách, bẹn, lưng.',
      'Khi ≥ 38,5°C và trẻ tỉnh, uống được: dùng Paracetamol 10 – 15 mg/kg/lần, cách nhau ít nhất 4 – 6 giờ, tổng không quá 60 mg/kg/ngày.',
      'Cho trẻ uống nhiều nước, sữa hoặc Oresol pha đúng tỷ lệ ghi trên gói.',
      'Theo dõi dấu hiệu nguy hiểm: li bì, co giật, khó thở, nôn tất cả mọi thứ, nổi ban xuất huyết → gọi 115 / đến viện ngay.',
    ],
    donts: [
      'KHÔNG dùng Aspirin cho trẻ em.',
      'KHÔNG lau người bằng cồn, nước đá, nước lạnh.',
      'KHÔNG ủ ấm, đắp chăn kín khi trẻ đang sốt.',
      'KHÔNG cho uống thuốc khi trẻ đang co giật.',
    ],
  },
  diabetes: {
    title: 'Đái tháo đường – Hạ / tăng đường huyết',
    level: 'danger',
    signs: 'Hạ đường huyết: run tay, vã mồ hôi, đói cồn cào, hoa mắt, lú lẫn. Tăng đường huyết: khát nhiều, tiểu nhiều, mệt lả, hơi thở mùi trái cây.',
    steps: [
      'Đo đường huyết bằng máy nếu có. Ghi lại kết quả và thời gian đo.',
      'Nghi HẠ đường huyết (dưới 3,9 mmol/L hoặc có triệu chứng) mà người bệnh còn TỈNH, nuốt được: cho uống/ăn 15 – 20 g đường hấp thu nhanh (½ ly nước cam / nước ngọt, 3 – 4 viên đường, 1 thìa canh mật ong pha nước).',
      'Sau 15 phút đo lại; nếu vẫn thấp, lặp lại thêm một lần. Khi ổn, cho ăn thêm bữa nhẹ (bánh mì, sữa).',
      'Nếu người bệnh lơ mơ, bất tỉnh: đặt NẰM NGHIÊNG AN TOÀN, KHÔNG cho ăn uống, báo ngay cho 115.',
      'Chuẩn bị loại insulin / thuốc đang dùng và giờ dùng liều gần nhất để báo nhân viên y tế.',
    ],
    donts: [
      'KHÔNG tiêm thêm insulin khi chưa đo đường huyết.',
      'KHÔNG đổ nước đường vào miệng người đang bất tỉnh (gây sặc).',
    ],
  },
  allergy: {
    title: 'Dị ứng – Nguy cơ sốc phản vệ',
    level: 'danger',
    signs: 'Nổi mề đay toàn thân, sưng môi / mặt / lưỡi, khó thở, khàn tiếng, choáng váng, tụt huyết áp.',
    steps: [
      'Ngừng ngay tiếp xúc với tác nhân nghi gây dị ứng (thuốc, thức ăn, côn trùng đốt).',
      'Nếu người bệnh có bút tiêm Adrenaline (EpiPen) đã được kê: tiêm ngay vào MẶT NGOÀI GIỮA ĐÙI theo hướng dẫn trên bút, ghi lại giờ tiêm.',
      'Đặt nằm ngửa, KÊ CAO CHÂN; nếu khó thở thì cho ngồi dậy; phụ nữ mang thai cho nằm nghiêng trái.',
      'Báo rõ cho 115: tên thuốc / thức ăn nghi ngờ và tiền sử dị ứng đã ghi trong hồ sơ.',
    ],
    donts: [
      'KHÔNG cho người bệnh đứng dậy, đi lại đột ngột.',
      'KHÔNG chờ xem triệu chứng có tự hết hay không.',
      'KHÔNG tự dùng lại loại thuốc đã từng gây dị ứng.',
    ],
  },
  g6pd: {
    title: 'Thiếu men G6PD – Phòng tan máu',
    level: 'warning',
    signs: 'Da và mắt vàng, nước tiểu sẫm màu (như nước trà, coca), mệt lả, da xanh tái.',
    steps: [
      'Thông báo ngay cho nhân viên y tế: người bệnh THIẾU MEN G6PD.',
      'Theo dõi các dấu hiệu tan máu như trên; nếu xuất hiện cần đến viện ngay.',
      'Mang theo giấy xét nghiệm / sổ theo dõi G6PD.',
    ],
    donts: [
      'KHÔNG tự dùng các thuốc có thể gây tan máu (một số kháng sinh nhóm sulfonamide, thuốc sốt rét primaquine, aspirin liều cao...) khi chưa hỏi bác sĩ.',
      'KHÔNG dùng long não / băng phiến, không ăn đậu tằm.',
    ],
  },
  stroke: {
    title: 'Tiền sử đột quỵ – Nhận biết đột quỵ tái phát',
    level: 'danger',
    signs: 'Méo miệng, yếu / liệt nửa người, nói khó, nhìn mờ đột ngột, mất thăng bằng.',
    steps: [
      'Kiểm tra nhanh theo F.A.S.T (xem tab "Đột quỵ F.A.S.T").',
      'GHI CHÍNH XÁC THỜI ĐIỂM bắt đầu triệu chứng (hoặc lần cuối thấy bình thường) – rất quan trọng để bác sĩ quyết định điều trị.',
      'Đặt người bệnh nằm nghiêng an toàn, đầu hơi cao; nới lỏng quần áo; lau sạch đờm dãi.',
      'Chuẩn bị đơn thuốc đang dùng, đặc biệt thuốc chống đông / chống kết tập tiểu cầu.',
    ],
    donts: [
      'KHÔNG cho ăn uống, kể cả nước và thuốc (rất dễ sặc).',
      'KHÔNG cạo gió, chích máu đầu ngón tay / dái tai.',
      'KHÔNG tự cho uống thuốc hạ áp, an cung ngưu hoàng hoàn.',
      'KHÔNG mất thời gian chữa mẹo tại nhà – mỗi phút đều quý giá.',
    ],
  },
  kidney: {
    title: 'Suy thận mạn – Lưu ý khi cấp cứu',
    level: 'warning',
    signs: 'Khó thở, phù nhiều, lơ mơ, mạch chậm hoặc không đều, yếu cơ.',
    steps: [
      'Báo cho 115: người bệnh suy thận mạn, có đang chạy thận nhân tạo không, lịch chạy thận gần nhất.',
      'Nếu có cầu nối động – tĩnh mạch (AVF) ở tay: KHÔNG đo huyết áp, không lấy máu, không băng ép tay đó.',
      'Theo dõi khó thở, phù, lơ mơ, mạch chậm / không đều (dấu hiệu tăng kali máu, quá tải dịch).',
      'Mang theo sổ chạy thận và kết quả xét nghiệm gần nhất.',
    ],
    donts: [
      'KHÔNG tự dùng thuốc giảm đau chống viêm (Ibuprofen, Diclofenac...).',
      'KHÔNG cho uống nhiều nước nếu người bệnh đang phải hạn chế dịch.',
    ],
  },
  dementia: {
    title: 'Sa sút trí tuệ – Hỗ trợ giao tiếp',
    level: 'info',
    signs: 'Người bệnh có thể không tự mô tả được triệu chứng, dễ hoảng loạn.',
    steps: [
      'Ở bên cạnh, nói chậm, câu ngắn, giọng nhẹ nhàng; gọi tên người bệnh.',
      'Quan sát kỹ và báo cho 115: đau ở đâu, có ngã không, đã uống thuốc gì.',
      'Chuẩn bị danh sách thuốc đang dùng, giấy tờ tùy thân và đi cùng người bệnh lên xe cấp cứu.',
    ],
    donts: [
      'KHÔNG để người bệnh ở một mình.',
      'KHÔNG cãi lý hay quát mắng khi người bệnh hoảng loạn.',
    ],
  },
  fall: {
    title: 'Nguy cơ ngã & gãy xương',
    level: 'warning',
    signs: 'Sau ngã: đau háng, chân bị ngắn và xoay ra ngoài, không đứng được; đau cổ, tê yếu tay chân.',
    steps: [
      'Nếu người bệnh vừa ngã: KHÔNG vội đỡ dậy. Hỏi đau ở đâu, có cử động được tay chân không.',
      'Nghi gãy cổ xương đùi: để nằm yên, kê gối dưới chân cho thoải mái, giữ ấm.',
      'Nghi chấn thương cột sống / cổ: giữ đầu – cổ – thân THẲNG TRỤC, không di chuyển người bệnh.',
      'Vết thương chảy máu: ép trực tiếp bằng gạc sạch (xem tab "Chảy máu nặng").',
    ],
    donts: [
      'KHÔNG kéo, nắn chỗ nghi gãy.',
      'KHÔNG xoa bóp, bôi dầu nóng vùng đau.',
    ],
  },
  gi_bleed: {
    title: 'Viêm loét dạ dày – Nghi xuất huyết tiêu hóa',
    level: 'danger',
    signs: 'Nôn ra máu hoặc dịch nâu như bã cà phê, đi ngoài phân đen, choáng váng, vã mồ hôi.',
    steps: [
      'Đặt người bệnh nằm nghỉ; nếu nôn thì cho NẰM NGHIÊNG để tránh sặc.',
      'Giữ ấm; theo dõi mạch, ý thức. Giữ lại mẫu chất nôn / phân (hoặc chụp ảnh) cho bác sĩ xem.',
      'Báo cho 115 các thuốc đang dùng (giảm đau, chống viêm, chống đông).',
    ],
    donts: [
      'KHÔNG cho ăn uống.',
      'KHÔNG dùng thuốc giảm đau chống viêm (Aspirin, Ibuprofen...).',
    ],
  },
  liver: {
    title: 'Viêm gan B / C – Lưu ý an toàn',
    level: 'info',
    signs: 'Dấu hiệu nặng: vàng da tăng nhanh, nôn ra máu, bụng chướng, lơ mơ.',
    steps: [
      'Báo cho nhân viên y tế tiền sử viêm gan B / C và thuốc kháng virus đang dùng.',
      'Khi sơ cứu vết thương chảy máu: đeo găng tay hoặc dùng túi nilon sạch, tránh tiếp xúc trực tiếp với máu.',
      'Theo dõi các dấu hiệu nặng như trên.',
    ],
    donts: [
      'KHÔNG tự dùng Paracetamol liều cao, không uống rượu bia.',
      'KHÔNG dùng thuốc nam, thuốc không rõ nguồn gốc.',
    ],
  },
  anticoagulant: {
    title: 'Đang dùng thuốc chống đông – Nguy cơ chảy máu',
    level: 'warning',
    signs: 'Chảy máu lâu cầm, bầm tím nhiều, nước tiểu đỏ, phân đen, đau đầu dữ dội sau va đập.',
    steps: [
      'Báo ngay cho 115 tên thuốc chống đông (Warfarin / Sintrom, Rivaroxaban / Xarelto, Apixaban / Eliquis, Dabigatran / Pradaxa...) và giờ uống liều gần nhất.',
      'Vết thương chảy máu: ép chặt trực tiếp LIÊN TỤC ÍT NHẤT 10 – 15 PHÚT, lâu hơn người bình thường.',
      'Mọi va đập vùng đầu (kể cả nhẹ) đều cần đi khám vì nguy cơ chảy máu não muộn.',
      'Theo dõi: đau đầu dữ dội, nôn, lơ mơ, nước tiểu đỏ, phân đen.',
    ],
    donts: [
      'KHÔNG tự ý ngừng hoặc uống bù thuốc chống đông.',
      'KHÔNG dùng thêm Aspirin, thuốc giảm đau chống viêm.',
    ],
  },
  hearing: {
    title: 'Khó nghe – Hỗ trợ giao tiếp',
    level: 'info',
    signs: 'Người bệnh có thể không nghe rõ câu hỏi của bạn hoặc nhân viên y tế.',
    steps: [
      'Đứng trước mặt, nói chậm, rõ, to vừa phải; dùng cử chỉ hoặc viết ra giấy / điện thoại.',
      'Kiểm tra và đeo máy trợ thính cho người bệnh nếu có.',
      'Báo cho nhân viên 115 và người đi cùng biết người bệnh khó nghe.',
    ],
    donts: [],
  },
  pregnancy: {
    title: 'Đang mang thai – Lưu ý tư thế',
    level: 'warning',
    signs: 'Ra máu, ra nước âm đạo, đau bụng nhiều, co giật, phù đột ngột, nhìn mờ.',
    steps: [
      'Cho nằm NGHIÊNG SANG TRÁI để tránh chèn ép mạch máu lớn.',
      'Báo cho 115: tuổi thai, có ra máu, ra nước, đau bụng, co giật hay không.',
      'Mang theo sổ khám thai và giấy tờ tùy thân.',
    ],
    donts: [
      'KHÔNG để nằm ngửa lâu.',
      'KHÔNG tự dùng thuốc.',
    ],
  },
};

/** Hướng dẫn chung khi người bệnh KHÔNG có bệnh nền được ghi nhận */
const GENERAL_FIRST_AID = {
  title: 'Sơ cứu chung trong lúc chờ xe 115',
  level: 'info',
  signs: 'Áp dụng cho mọi trường hợp cấp cứu chưa rõ nguyên nhân.',
  steps: [
    'Đảm bảo an toàn hiện trường cho bạn và người bị nạn (tránh xe cộ, điện, lửa...).',
    'Kiểm tra ý thức: gọi to, vỗ nhẹ vai. Kiểm tra nhịp thở: nhìn lồng ngực có di động trong 10 giây.',
    'Bất tỉnh và KHÔNG thở hoặc thở ngáp → bắt đầu ÉP TIM NGAY (tab "Ngừng tim – CPR").',
    'Bất tỉnh nhưng còn thở → đặt nằm nghiêng an toàn, theo dõi liên tục.',
    'Còn tỉnh: để ở tư thế thoải mái, giữ ấm, trấn an; chưa cho ăn uống cho tới khi nhân viên y tế đánh giá.',
    'Mở cửa, bật đèn, nhờ người ra đầu ngõ đón xe cấp cứu.',
  ],
  donts: [
    'KHÔNG di chuyển người bị nạn nếu nghi chấn thương cột sống, trừ khi có nguy hiểm tại chỗ.',
  ],
};

/** Các tab sơ cứu nhanh phổ biến trong bảng cấp cứu */
const QUICK_FIRST_AID = [
  {
    id: 'cpr',
    title: 'Ngừng tim – CPR',
    sections: [
      {
        heading: 'Người lớn & trẻ lớn',
        steps: [
          'Đặt người bệnh nằm ngửa trên mặt phẳng cứng (sàn nhà).',
          'Đặt gót bàn tay lên nửa dưới xương ức (giữa ngực), tay kia chồng lên, các ngón đan vào nhau.',
          'Giữ thẳng tay, dùng sức thân người ép xuống sâu 5 – 6 cm, tốc độ 100 – 120 lần/phút. Để ngực nảy lên hoàn toàn sau mỗi lần ép.',
          'Nếu đã được huấn luyện: 30 lần ép tim – 2 lần thổi ngạt. Nếu không: CHỈ ÉP TIM LIÊN TỤC, không ngừng.',
          'Nếu có máy sốc tim tự động (AED): bật máy và làm theo hướng dẫn bằng giọng nói.',
          'Tiếp tục cho tới khi nhân viên y tế tới hoặc người bệnh thở lại bình thường.',
        ],
      },
      {
        heading: 'Trẻ em (1 tuổi – dậy thì)',
        steps: [
          'Ép bằng 1 hoặc 2 bàn tay ở giữa ngực, sâu khoảng 5 cm (1/3 bề dày lồng ngực), 100 – 120 lần/phút.',
          'Nếu được huấn luyện: 30 lần ép – 2 lần thổi ngạt.',
        ],
      },
      {
        heading: 'Trẻ nhũ nhi (dưới 1 tuổi)',
        steps: [
          'Dùng 2 ngón tay ép giữa ngực, ngay dưới đường nối hai núm vú, sâu khoảng 4 cm, 100 – 120 lần/phút.',
        ],
      },
    ],
    metronome: true,
  },
  {
    id: 'choking',
    title: 'Hóc dị vật',
    sections: [
      {
        heading: 'Người lớn & trẻ trên 1 tuổi',
        steps: [
          'Nếu còn ho được: khuyến khích ho mạnh, KHÔNG vỗ lưng.',
          'Nếu không ho, không nói, không thở được: đứng phía sau, cho người bệnh cúi về trước, dùng gót bàn tay vỗ mạnh 5 lần vào giữa hai bả vai.',
          'Nếu dị vật chưa ra: làm nghiệm pháp Heimlich – vòng tay ôm bụng, nắm tay đặt trên rốn, dưới xương ức, giật mạnh vào trong và lên trên 5 lần.',
          'Luân phiên 5 lần vỗ lưng – 5 lần ép bụng đến khi dị vật ra.',
          'Nếu người bệnh bất tỉnh: đặt nằm xuống, gọi 115 và bắt đầu CPR.',
        ],
      },
      {
        heading: 'Trẻ dưới 1 tuổi',
        steps: [
          'Đặt trẻ nằm sấp dọc trên cẳng tay, đầu thấp hơn thân, đỡ chắc cằm. Vỗ lưng 5 lần giữa hai bả vai.',
          'Lật ngửa trẻ, dùng 2 ngón tay ấn ngực 5 lần (vị trí như ép tim).',
          'Luân phiên 5 vỗ lưng – 5 ấn ngực. KHÔNG ép bụng trẻ dưới 1 tuổi, KHÔNG dùng tay móc mù vào họng.',
        ],
      },
    ],
  },
  {
    id: 'stroke',
    title: 'Đột quỵ F.A.S.T',
    sections: [
      {
        heading: 'Nhận biết nhanh',
        steps: [
          'F – Face (Mặt): Bảo người bệnh cười – miệng có bị méo, lệch một bên?',
          'A – Arm (Tay): Giơ hai tay ra trước – một tay có bị rơi xuống, yếu hơn?',
          'S – Speech (Lời nói): Nói một câu đơn giản – có nói khó, ngọng, khó hiểu?',
          'T – Time (Thời gian): Có BẤT KỲ dấu hiệu nào → GỌI 115 NGAY, ghi lại giờ khởi phát.',
          'Lưu ý thêm: mất thăng bằng đột ngột, nhìn mờ / mất thị lực đột ngột cũng là dấu hiệu đột quỵ.',
        ],
      },
      {
        heading: 'Trong lúc chờ xe',
        steps: [
          'Nằm nghiêng an toàn, đầu hơi cao; nới lỏng quần áo.',
          'KHÔNG cho ăn uống, KHÔNG cạo gió, chích máu đầu ngón tay, KHÔNG tự cho thuốc.',
        ],
      },
    ],
  },
  {
    id: 'bleeding',
    title: 'Chảy máu nặng',
    sections: [
      {
        heading: 'Cầm máu',
        steps: [
          'Đeo găng tay hoặc dùng túi nilon sạch nếu có.',
          'Dùng gạc / khăn sạch ÉP TRỰC TIẾP, mạnh và liên tục vào vết thương ít nhất 10 phút; không mở ra kiểm tra.',
          'Nếu máu thấm qua, đặt thêm gạc lên trên và tiếp tục ép (không bỏ lớp cũ).',
          'Nâng cao phần bị thương (nếu không nghi gãy xương). Cho nằm, giữ ấm, theo dõi dấu hiệu sốc (da tái lạnh, vã mồ hôi, lơ mơ).',
          'Chảy máu ồ ạt ở tay / chân không cầm được bằng ép trực tiếp: buộc garô phía trên vết thương 5 – 7 cm, GHI RÕ GIỜ BUỘC.',
          'Có dị vật cắm vào vết thương: KHÔNG rút ra, chèn gạc xung quanh để cố định.',
        ],
      },
    ],
  },
];

/* ---------------------------------------------------------------------
 * 5. HÀM TIỆN ÍCH DÙNG CHUNG (Utils)
 * ------------------------------------------------------------------- */
const Utils = {
  /** Chống tấn công XSS: chuyển ký tự đặc biệt thành thực thể HTML trước khi chèn vào innerHTML */
  escapeHTML(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  /** Tạo thẻ SVG icon lấy từ "sprite" khai báo sẵn trong index.html */
  icon(name, extraClass = '') {
    return `<svg class="icon ${extraClass}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  },

  /** Lấy ngày hôm nay theo giờ máy (định dạng YYYY-MM-DD) – tránh lệch múi giờ khi dùng toISOString */
  todayISO() {
    return Utils.toISODate(new Date());
  },

  /** Đổi đối tượng Date thành chuỗi YYYY-MM-DD theo giờ địa phương */
  toISODate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  },

  /** Cộng thêm số ngày vào một ngày ISO, trả về ngày ISO mới */
  addDays(isoDate, days) {
    const date = new Date(`${isoDate}T00:00:00`);
    date.setDate(date.getDate() + days);
    return Utils.toISODate(date);
  },

  /** Đổi YYYY-MM-DD -> DD/MM/YYYY để hiển thị kiểu Việt Nam */
  formatDate(isoDate) {
    if (!isoDate) return '';
    const [y, m, d] = isoDate.split('-');
    return `${d}/${m}/${y}`;
  },

  /** Lấy tên thứ trong tuần bằng tiếng Việt từ ngày ISO */
  weekdayName(isoDate) {
    const names = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
    return names[new Date(`${isoDate}T00:00:00`).getDay()];
  },

  /** Định dạng số tiền theo kiểu Việt Nam: 350000 -> "350.000đ" */
  formatCurrency(amount) {
    return `${Number(amount || 0).toLocaleString('vi-VN')}đ`;
  },

  /** Tính tuổi tròn năm từ ngày sinh ISO */
  calcAge(dobISO) {
    if (!dobISO) return null;
    const dob = new Date(`${dobISO}T00:00:00`);
    const now = new Date();
    let age = now.getFullYear() - dob.getFullYear();
    const birthdayPassed = now.getMonth() > dob.getMonth()
      || (now.getMonth() === dob.getMonth() && now.getDate() >= dob.getDate());
    if (!birthdayPassed) age -= 1;
    return age;
  },

  /** Mô tả tuổi dễ đọc: trẻ dưới 1 tuổi hiển thị theo tháng */
  describeAge(dobISO) {
    const age = Utils.calcAge(dobISO);
    if (age === null) return 'Chưa rõ tuổi';
    if (age >= 1) return `${age} tuổi`;
    const dob = new Date(`${dobISO}T00:00:00`);
    const now = new Date();
    let months = (now.getFullYear() - dob.getFullYear()) * 12 + (now.getMonth() - dob.getMonth());
    if (now.getDate() < dob.getDate()) months -= 1;
    return `${Math.max(months, 0)} tháng tuổi`;
  },

  /** Phân nhóm tuổi: dưới 16 = Trẻ em (theo Luật Trẻ em), 16 – 59 = Người lớn, từ 60 = Người cao tuổi */
  getAgeGroup(age) {
    if (age === null || age === undefined) return { key: 'adult', label: 'Chưa xác định' };
    if (age < 16) return { key: 'child', label: 'Trẻ em' };
    if (age < 60) return { key: 'adult', label: 'Người lớn' };
    return { key: 'elderly', label: 'Người cao tuổi' };
  },

  /**
   * Tính chỉ số BMI và nhận xét thể trạng.
   * - Người từ 18 tuổi: dùng ngưỡng WHO cho người châu Á (Bộ Y tế Việt Nam áp dụng).
   * - Dưới 18 tuổi: BMI phải đối chiếu biểu đồ tăng trưởng theo tuổi & giới nên chỉ hiển thị chỉ số.
   */
  calcBMI(heightCm, weightKg, age) {
    const h = Number(heightCm);
    const w = Number(weightKg);
    if (!h || !w || h <= 0 || w <= 0) return null;
    const value = w / ((h / 100) ** 2);
    const rounded = Math.round(value * 10) / 10;
    if (age !== null && age !== undefined && age < 18) {
      return { value: rounded, label: 'Trẻ dưới 18 tuổi: cần đối chiếu biểu đồ BMI theo tuổi của WHO', level: 'info' };
    }
    if (value < 18.5) return { value: rounded, label: 'Thiếu cân – nên bổ sung dinh dưỡng', level: 'warning' };
    if (value < 23) return { value: rounded, label: 'Bình thường – thể trạng cân đối', level: 'good' };
    if (value < 25) return { value: rounded, label: 'Thừa cân – nên tăng vận động', level: 'warning' };
    if (value < 30) return { value: rounded, label: 'Béo phì độ I – nên gặp bác sĩ dinh dưỡng', level: 'danger' };
    return { value: rounded, label: 'Béo phì độ II – nguy cơ cao bệnh tim mạch, tiểu đường', level: 'danger' };
  },

  /** Lấy 2 chữ cái đầu để làm ảnh đại diện (VD: "Nguyễn Văn Hùng" -> "VH") */
  initials(fullName) {
    const words = String(fullName || '').trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return '?';
    if (words.length === 1) return words[0].charAt(0).toUpperCase();
    return (words[words.length - 2].charAt(0) + words[words.length - 1].charAt(0)).toUpperCase();
  },

  /** Bỏ dấu tiếng Việt + chữ thường để so khớp từ khóa (VD: "Dị Ứng" -> "di ung") */
  normalize(text) {
    return String(text || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/đ/g, 'd');
  },

  /** Che bớt email khi hiển thị (VD: nguyenvana@gmail.com -> ng******@gmail.com) */
  maskEmail(email) {
    const [name, domain] = String(email).split('@');
    if (!domain) return email;
    const visible = name.slice(0, 2);
    return `${visible}${'*'.repeat(Math.max(name.length - 2, 3))}@${domain}`;
  },

  /** Che giữa chuỗi số (VD: CCCD 001203004567 -> 0012****4567) */
  maskMiddle(value, keepStart = 4, keepEnd = 4) {
    const str = String(value || '');
    if (str.length <= keepStart + keepEnd) return str;
    return str.slice(0, keepStart) + '*'.repeat(str.length - keepStart - keepEnd) + str.slice(-keepEnd);
  },

  /** Tạo mã định danh ngẫu nhiên có tiền tố (VD: "mem_lq3k9x...") */
  genId(prefix) {
    const random = (crypto.getRandomValues ? crypto.getRandomValues(new Uint32Array(1))[0] : Math.random() * 1e9).toString(36);
    return `${prefix}_${Date.now().toString(36)}${random}`;
  },

  /** Tạo chuỗi ngẫu nhiên an toàn từ bảng ký tự cho trước */
  randomString(length, alphabet) {
    const values = crypto.getRandomValues(new Uint32Array(length));
    return Array.from(values, (v) => alphabet[v % alphabet.length]).join('');
  },

  /** Tạo mật khẩu tạm thời 8 ký tự gồm chữ hoa, chữ thường và số (dùng cho Quên mật khẩu) */
  randomPassword() {
    const letters = Utils.randomString(5, 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz');
    const digits = Utils.randomString(3, '23456789');
    return letters + digits;
  },

  /** Hàm "băm" đơn giản ra số nguyên – dùng để giả lập khung giờ đã kín một cách CỐ ĐỊNH */
  hashNumber(text) {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  },

  /** Giả lập một số khung giờ đã có bệnh nhân khác đặt (để giao diện giống thật) */
  isSlotPseudoBusy(doctorId, date, time) {
    return Utils.hashNumber(`${doctorId}|${date}|${time}`) % 5 === 0;
  },

  /** Kiểm tra một mốc ngày + giờ đã trôi qua hay chưa */
  isPast(isoDate, time = '23:59') {
    return new Date(`${isoDate}T${time}:00`).getTime() < Date.now();
  },

  /** Tạm dừng một khoảng thời gian (dùng với await) */
  sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  },

  /** Thuật toán băm SHA-256 viết thuần JS (để không lưu mật khẩu dạng chữ thường) */
  sha256: (() => {
    // Sinh 64 hằng số K và 8 giá trị khởi tạo H theo đúng định nghĩa chuẩn SHA-256
    const K = [];
    const H0 = [];
    const isPrime = (n) => { for (let f = 2; f * f <= n; f += 1) if (n % f === 0) return false; return true; };
    for (let n = 2, found = 0; found < 64; n += 1) {
      if (isPrime(n)) {
        if (found < 8) H0[found] = (Math.pow(n, 1 / 2) * 0x100000000) | 0;
        K[found] = (Math.pow(n, 1 / 3) * 0x100000000) | 0;
        found += 1;
      }
    }
    const rotr = (x, r) => (x >>> r) | (x << (32 - r));

    return function sha256Hex(message) {
      // Bước 1: chuyển chuỗi sang mảng byte UTF-8 và thêm phần đệm (padding)
      const bytes = Array.from(new TextEncoder().encode(message));
      const bitLength = bytes.length * 8;
      bytes.push(0x80);
      while (bytes.length % 64 !== 56) bytes.push(0);
      const hi = Math.floor(bitLength / 0x100000000);
      const lo = bitLength >>> 0;
      [hi, lo].forEach((v) => bytes.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255));

      // Bước 2: xử lý từng khối 512 bit
      const H = H0.slice();
      const W = new Array(64);
      for (let i = 0; i < bytes.length; i += 64) {
        for (let t = 0; t < 16; t += 1) {
          W[t] = (bytes[i + 4 * t] << 24) | (bytes[i + 4 * t + 1] << 16) | (bytes[i + 4 * t + 2] << 8) | bytes[i + 4 * t + 3];
        }
        for (let t = 16; t < 64; t += 1) {
          const s0 = rotr(W[t - 15], 7) ^ rotr(W[t - 15], 18) ^ (W[t - 15] >>> 3);
          const s1 = rotr(W[t - 2], 17) ^ rotr(W[t - 2], 19) ^ (W[t - 2] >>> 10);
          W[t] = (W[t - 16] + s0 + W[t - 7] + s1) | 0;
        }
        let [a, b, c, d, e, f, g, h] = H;
        for (let t = 0; t < 64; t += 1) {
          const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
          const ch = (e & f) ^ (~e & g);
          const temp1 = (h + S1 + ch + K[t] + W[t]) | 0;
          const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
          const maj = (a & b) ^ (a & c) ^ (b & c);
          const temp2 = (S0 + maj) | 0;
          h = g; g = f; f = e; e = (d + temp1) | 0;
          d = c; c = b; b = a; a = (temp1 + temp2) | 0;
        }
        H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
        H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
      }
      // Bước 3: xuất kết quả dạng chuỗi hex 64 ký tự
      return H.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
    };
  })(),
};

/** Bảng tra nhanh bác sĩ & chuyên khoa theo id */
const DOCTOR_INDEX = Object.fromEntries(DOCTORS.map((d) => [d.id, d]));
const SPECIALTY_INDEX = Object.fromEntries(SPECIALTIES.map((s) => [s.id, s]));

/* ---------------------------------------------------------------------
 * 6. LỚP LƯU TRỮ CỤC BỘ (LocalDB) – đọc/ghi localStorage an toàn
 * ------------------------------------------------------------------- */
const LocalDB = {
  /** Đọc JSON từ localStorage, trả về giá trị mặc định nếu chưa có hoặc dữ liệu hỏng */
  read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
      console.error(`[LocalDB] Không đọc được khóa "${key}":`, error);
      return fallback;
    }
  },

  /** Ghi dữ liệu dạng JSON vào localStorage */
  write(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  },

  /** Lấy toàn bộ tài khoản: { username: userObject } */
  getUsers() {
    return LocalDB.read(STORAGE_KEYS.USERS, {});
  },

  /** Lưu toàn bộ tài khoản */
  saveUsers(users) {
    LocalDB.write(STORAGE_KEYS.USERS, users);
  },

  /** Lấy dữ liệu riêng của 1 tài khoản (gia đình, lịch hẹn, lịch sử khám) */
  getUserData(username) {
    return LocalDB.read(STORAGE_KEYS.USER_DATA_PREFIX + username, { family: [], appointments: [], history: [] });
  },

  /** Lưu dữ liệu riêng của 1 tài khoản */
  saveUserData(username, data) {
    LocalDB.write(STORAGE_KEYS.USER_DATA_PREFIX + username, data);
  },
};

/* ---------------------------------------------------------------------
 * 7. LỖI API – đối tượng lỗi có kèm mã trạng thái HTTP
 * ------------------------------------------------------------------- */
class ApiError extends Error {
  constructor(message, status = 400, field = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status; // Mã HTTP: 400, 401, 404, 409...
    this.field = field;   // Tên trường gây lỗi (nếu có) để giao diện tô đỏ đúng ô
  }
}

/* ---------------------------------------------------------------------
 * 8. MÁY CHỦ GIẢ LẬP (MockServer)
 *    Mô phỏng các API REST của backend, lưu dữ liệu vào localStorage.
 *    Khi có backend thật, chỉ cần bật API_CONFIG.USE_REAL_SERVER = true.
 * ------------------------------------------------------------------- */
const MockServer = {
  /** Bộ nhớ phiên đăng nhập: token -> username (mất khi tải lại trang, đúng yêu cầu luôn mở trang Đăng nhập) */
  sessions: new Map(),

  /** Bảng định tuyến: [phương thức, mẫu đường dẫn, tên hàm xử lý] */
  routes: [
    ['POST', /^\/api\/auth\/register$/, 'register'],
    ['POST', /^\/api\/auth\/login$/, 'login'],
    ['POST', /^\/api\/auth\/forgot-password$/, 'forgotPassword'],
    ['POST', /^\/api\/auth\/logout$/, 'logout'],
    ['PUT', /^\/api\/users\/me$/, 'updateProfile'],
    ['GET', /^\/api\/family$/, 'listFamily'],
    ['POST', /^\/api\/family$/, 'createMember'],
    ['PUT', /^\/api\/family\/([\w-]+)$/, 'updateMember'],
    ['DELETE', /^\/api\/family\/([\w-]+)$/, 'deleteMember'],
    ['GET', /^\/api\/appointments$/, 'listAppointments'],
    ['POST', /^\/api\/appointments$/, 'createAppointment'],
    ['PATCH', /^\/api\/appointments\/([\w-]+)\/cancel$/, 'cancelAppointment'],
    ['GET', /^\/api\/medical-history$/, 'listHistory'],
    ['GET', /^\/api\/doctors\/([\w-]+)\/busy$/, 'doctorBusySlots'],
    // Các API chỉ dành cho tài khoản BÁC SĨ
    ['GET', /^\/api\/doctor\/appointments$/, 'doctorAppointments'],
    ['POST', /^\/api\/doctor\/appointments\/([\w-]+)\/complete$/, 'doctorCompleteAppointment'],
  ],

  /** Điểm vào duy nhất: tìm route phù hợp và gọi hàm xử lý */
  handle(method, path, body, token) {
    const [pathname, queryString] = path.split('?');
    for (const [routeMethod, pattern, handlerName] of MockServer.routes) {
      const match = pathname.match(pattern);
      if (routeMethod === method && match) {
        return MockServer[handlerName]({
          body: body || {},
          params: match.slice(1),
          query: new URLSearchParams(queryString || ''),
          token,
        });
      }
    }
    throw new ApiError(`Không tìm thấy API ${method} ${pathname}`, 404);
  },

  /** Xác thực token, trả về username; ném lỗi 401 nếu chưa đăng nhập */
  requireUser(token) {
    const username = MockServer.sessions.get(token);
    if (!username) throw new ApiError('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại', 401);
    return username;
  },

  /** Xác thực token VÀ yêu cầu tài khoản là bác sĩ; trả về đối tượng user (có doctorId) */
  requireDoctor(token) {
    const username = MockServer.requireUser(token);
    const user = LocalDB.getUsers()[username];
    if (!user || user.role !== 'doctor' || !DOCTOR_INDEX[user.doctorId]) {
      throw new ApiError('Chức năng này chỉ dành cho tài khoản bác sĩ', 403);
    }
    return user;
  },

  /** Xác thực token VÀ chặn tài khoản bác sĩ dùng các chức năng của bệnh nhân (đặt lịch, hồ sơ gia đình...) */
  requirePatient(token) {
    const username = MockServer.requireUser(token);
    const user = LocalDB.getUsers()[username];
    if (user && user.role === 'doctor') throw new ApiError('Tài khoản bác sĩ không dùng được chức năng này', 403);
    return username;
  },

  /** Loại bỏ thông tin nhạy cảm (mật khẩu đã băm, muối) trước khi trả về giao diện */
  publicUser(user) {
    const { passwordHash, salt, ...safe } = user;
    return safe;
  },

  /** Tạo vài lần khám mẫu để mục "Hẹn tái khám" có dữ liệu minh họa */
  buildSampleHistory() {
    const today = Utils.todayISO();
    const visit1 = Utils.addDays(today, -20);
    const visit2 = Utils.addDays(today, -45);
    const visit3 = Utils.addDays(today, -95);
    return [
      {
        id: Utils.genId('his'), patientId: 'owner', isSample: true,
        date: visit1, specialty: 'noi', doctorId: 'dr-noi-1',
        diagnosis: 'Viêm dạ dày cấp',
        prescription: [
          { drug: 'Omeprazol 20mg', usage: '1 viên/lần × 2 lần/ngày, uống trước ăn 30 phút', days: 28 },
          { drug: 'Gaviscon (gói)', usage: '1 gói sau ăn khi đau rát thượng vị', days: 14 },
        ],
        advice: 'Ăn đúng giờ, tránh đồ cay nóng, rượu bia, cà phê.',
        revisitDate: Utils.addDays(visit1, 28),
      },
      {
        id: Utils.genId('his'), patientId: 'owner', isSample: true,
        date: visit2, specialty: 'timmach', doctorId: 'dr-tm-1',
        diagnosis: 'Theo dõi tăng huyết áp',
        prescription: [
          { drug: 'Amlodipin 5mg', usage: '1 viên/ngày, uống buổi sáng sau ăn', days: 30 },
        ],
        advice: 'Đo huyết áp tại nhà mỗi sáng, ăn nhạt (dưới 5g muối/ngày), đi bộ 30 phút/ngày.',
        revisitDate: Utils.addDays(visit2, 30),
      },
      {
        id: Utils.genId('his'), patientId: 'owner', isSample: true,
        date: visit3, specialty: 'tmh', doctorId: 'dr-tmh-1',
        diagnosis: 'Viêm họng cấp',
        prescription: [
          { drug: 'Paracetamol 500mg', usage: '1 viên khi sốt ≥ 38,5°C, cách nhau 4 – 6 giờ', days: 5 },
          { drug: 'Nước muối sinh lý 0,9%', usage: 'Súc họng 3 lần/ngày', days: 7 },
        ],
        advice: 'Uống nhiều nước ấm, giữ ấm cổ.',
        revisitDate: null,
      },
    ];
  },

  /* ---------------- API XÁC THỰC ---------------- */

  /** POST /api/auth/register – Tạo tài khoản mới */
  register({ body }) {
    const users = LocalDB.getUsers();
    const username = String(body.username || '').trim().toLowerCase();
    const email = String(body.email || '').trim().toLowerCase();

    // Kiểm tra trùng lặp phía máy chủ (giao diện đã kiểm tra định dạng)
    if (!username || !body.password) throw new ApiError('Thiếu thông tin đăng ký', 400);
    if (users[username]) throw new ApiError('Tên tài khoản đã tồn tại, vui lòng chọn tên khác', 409, 'reg-username');
    const allUsers = Object.values(users);
    if (allUsers.some((u) => u.email === email)) throw new ApiError('Email này đã được đăng ký', 409, 'reg-email');
    if (allUsers.some((u) => u.cccd === body.cccd)) throw new ApiError('Số CCCD này đã được đăng ký', 409, 'reg-cccd');

    // Băm mật khẩu kèm "muối" ngẫu nhiên – không bao giờ lưu mật khẩu gốc
    const salt = Utils.randomString(16, 'abcdefghijklmnopqrstuvwxyz0123456789');
    const user = {
      username,
      fullName: body.fullName.trim(),
      email,
      dob: body.dob,
      cccd: body.cccd,
      bhyt: body.bhyt,
      phone: body.phone,
      address: body.address.trim(),
      salt,
      passwordHash: Utils.sha256(`${salt}:${body.password}`),
      role: 'patient', // Đăng ký công khai luôn là bệnh nhân; tài khoản bác sĩ do bệnh viện cấp (createDoctorAccount)
      createdAt: new Date().toISOString(),
    };
    users[username] = user;
    LocalDB.saveUsers(users);

    // Khởi tạo hồ sơ gia đình với thành viên mặc định là CHỦ TÀI KHOẢN
    LocalDB.saveUserData(username, {
      family: [{
        id: 'owner', isOwner: true, fullName: user.fullName, relation: 'Chủ tài khoản',
        gender: '', dob: user.dob, height: '', weight: '', bhyt: user.bhyt,
        diseases: [], customDiseases: [], notes: '',
      }],
      appointments: [],
      history: MockServer.buildSampleHistory(),
    });
    return { user: MockServer.publicUser(user) };
  },

  /**
   * Tạo tài khoản BÁC SĨ (KHÔNG có API công khai – chỉ gọi nội bộ từ accounts.js / quản trị viên).
   * @param {{username, password, doctorId, email, phone}} account
   */
  createDoctorAccount(account) {
    const users = LocalDB.getUsers();
    const username = String(account.username || '').trim().toLowerCase();
    const doctor = DOCTOR_INDEX[account.doctorId];
    if (!username || !account.password || !doctor) throw new ApiError('Thiếu thông tin tài khoản bác sĩ', 400);
    if (users[username]) throw new ApiError('Tên tài khoản đã tồn tại', 409);
    const salt = Utils.randomString(16, 'abcdefghijklmnopqrstuvwxyz0123456789');
    users[username] = {
      username,
      role: 'doctor',
      doctorId: doctor.id,
      fullName: `${doctor.title} ${doctor.name}`,
      email: String(account.email || '').trim().toLowerCase(),
      phone: account.phone || '',
      salt,
      passwordHash: Utils.sha256(`${salt}:${account.password}`),
      createdAt: new Date().toISOString(),
    };
    LocalDB.saveUsers(users);
    return MockServer.publicUser(users[username]);
  },

  /** POST /api/auth/login – Đăng nhập */
  login({ body }) {
    const users = LocalDB.getUsers();
    const username = String(body.username || '').trim().toLowerCase();
    const user = users[username];
    if (!user) throw new ApiError('Không tìm thấy tài khoản trên hệ thống', 404, 'login-username');
    if (Utils.sha256(`${user.salt}:${body.password}`) !== user.passwordHash) {
      throw new ApiError('Sai mật khẩu, vui lòng thử lại', 401, 'login-password');
    }
    const token = Utils.randomString(32, 'abcdefghijklmnopqrstuvwxyz0123456789');
    MockServer.sessions.set(token, username);
    return { token, user: MockServer.publicUser(user) };
  },

  /** POST /api/auth/forgot-password – Cấp mật khẩu tạm và "gửi" về email */
  forgotPassword({ body }) {
    const email = String(body.email || '').trim().toLowerCase();
    const users = LocalDB.getUsers();
    const user = Object.values(users).find((u) => u.email === email);
    if (!user) throw new ApiError('Email này chưa được đăng ký trên hệ thống', 404, 'forgot-email');

    // Tạo mật khẩu tạm thời mới và cập nhật vào tài khoản
    const tempPassword = Utils.randomPassword();
    user.passwordHash = Utils.sha256(`${user.salt}:${tempPassword}`);
    users[user.username] = user;
    LocalDB.saveUsers(users);

    // Máy chủ thật sẽ gửi email qua dịch vụ SMTP. Bản giả lập trả mật khẩu về để bạn thử đăng nhập.
    return { sentTo: Utils.maskEmail(user.email), username: user.username, demoTempPassword: tempPassword };
  },

  /** POST /api/auth/logout – Hủy phiên đăng nhập */
  logout({ token }) {
    MockServer.sessions.delete(token);
    return { success: true };
  },

  /** PUT /api/users/me – Cập nhật số điện thoại & địa chỉ */
  updateProfile({ body, token }) {
    const username = MockServer.requireUser(token);
    const users = LocalDB.getUsers();
    const user = users[username];
    if (body.phone !== undefined) user.phone = body.phone;
    if (body.address !== undefined) user.address = String(body.address).trim();
    users[username] = user;
    LocalDB.saveUsers(users);
    return { user: MockServer.publicUser(user) };
  },

  /* ---------------- API HỒ SƠ GIA ĐÌNH ---------------- */

  /** GET /api/family – Danh sách thành viên */
  listFamily({ token }) {
    const username = MockServer.requirePatient(token);
    return LocalDB.getUserData(username).family;
  },

  /** Chuẩn hóa dữ liệu thành viên nhận từ giao diện (chỉ giữ các trường hợp lệ) */
  sanitizeMember(body) {
    return {
      fullName: String(body.fullName || '').trim(),
      relation: String(body.relation || '').trim(),
      gender: String(body.gender || ''),
      dob: String(body.dob || ''),
      height: body.height ? Number(body.height) : '',
      weight: body.weight ? Number(body.weight) : '',
      bhyt: String(body.bhyt || '').trim().toUpperCase(),
      diseases: Array.isArray(body.diseases) ? body.diseases.filter((id) => DISEASE_INDEX[id]) : [],
      customDiseases: Array.isArray(body.customDiseases) ? body.customDiseases.map((d) => String(d).trim()).filter(Boolean) : [],
      notes: String(body.notes || '').trim(),
    };
  },

  /** POST /api/family – Thêm thành viên */
  createMember({ body, token }) {
    const username = MockServer.requirePatient(token);
    const data = LocalDB.getUserData(username);
    const member = { id: Utils.genId('mem'), isOwner: false, ...MockServer.sanitizeMember(body) };
    if (!member.fullName || !member.relation || !member.dob) throw new ApiError('Vui lòng nhập đủ họ tên, mối quan hệ và ngày sinh', 400);
    data.family.push(member);
    LocalDB.saveUserData(username, data);
    return member;
  },

  /** PUT /api/family/:id – Cập nhật thành viên (chủ tài khoản giữ nguyên tên, ngày sinh, quan hệ) */
  updateMember({ body, params, token }) {
    const username = MockServer.requirePatient(token);
    const data = LocalDB.getUserData(username);
    const index = data.family.findIndex((m) => m.id === params[0]);
    if (index === -1) throw new ApiError('Không tìm thấy thành viên', 404);
    const current = data.family[index];
    const incoming = MockServer.sanitizeMember(body);
    if (current.isOwner) {
      incoming.fullName = current.fullName;
      incoming.dob = current.dob;
      incoming.relation = current.relation;
    }
    data.family[index] = { ...current, ...incoming };
    LocalDB.saveUserData(username, data);
    return data.family[index];
  },

  /** DELETE /api/family/:id – Xóa thành viên (không cho xóa chủ tài khoản) */
  deleteMember({ params, token }) {
    const username = MockServer.requirePatient(token);
    const data = LocalDB.getUserData(username);
    const member = data.family.find((m) => m.id === params[0]);
    if (!member) throw new ApiError('Không tìm thấy thành viên', 404);
    if (member.isOwner) throw new ApiError('Không thể xóa hồ sơ chủ tài khoản', 403);
    data.family = data.family.filter((m) => m.id !== params[0]);
    LocalDB.saveUserData(username, data);
    return { success: true };
  },

  /* ---------------- API LỊCH HẸN ---------------- */

  /** Gom toàn bộ lịch hẹn của MỌI tài khoản (để kiểm tra trùng giờ bác sĩ giữa các bệnh nhân) */
  allActiveAppointments() {
    return Object.keys(LocalDB.getUsers())
      .flatMap((username) => LocalDB.getUserData(username).appointments)
      .filter((a) => a.status === 'booked');
  },

  /** GET /api/doctors/:id/busy?date=YYYY-MM-DD – Các khung giờ đã kín của bác sĩ */
  doctorBusySlots({ params, query, token }) {
    MockServer.requireUser(token);
    const doctorId = params[0];
    const date = query.get('date');
    const allSlots = [...TIME_SLOTS.morning, ...TIME_SLOTS.afternoon];
    const booked = MockServer.allActiveAppointments()
      .filter((a) => a.doctorId === doctorId && a.date === date)
      .map((a) => a.time);
    const pseudo = allSlots.filter((time) => Utils.isSlotPseudoBusy(doctorId, date, time));
    return [...new Set([...booked, ...pseudo])];
  },

  /** GET /api/appointments – Danh sách lịch hẹn của tài khoản */
  listAppointments({ token }) {
    const username = MockServer.requirePatient(token);
    return LocalDB.getUserData(username).appointments;
  },

  /** POST /api/appointments – Tạo lịch hẹn (khám tại viện, tái khám, tư vấn từ xa, tại nhà) */
  createAppointment({ body, token }) {
    const username = MockServer.requirePatient(token);
    const data = LocalDB.getUserData(username);

    if (!APPOINTMENT_TYPES[body.type]) throw new ApiError('Loại lịch hẹn không hợp lệ', 400);
    const patient = data.family.find((m) => m.id === body.patientId);
    if (!patient) throw new ApiError('Vui lòng chọn người khám', 400);
    if (!body.date || body.date < Utils.todayISO()) throw new ApiError('Ngày hẹn không hợp lệ', 400);

    // Các loại lịch có bác sĩ + khung giờ cụ thể: kiểm tra khung giờ còn trống
    const slotTypes = ['hospital', 'revisit', 'tele'];
    if (slotTypes.includes(body.type)) {
      const doctor = DOCTOR_INDEX[body.doctorId];
      if (!doctor) throw new ApiError('Vui lòng chọn bác sĩ', 400);
      if (!body.time) throw new ApiError('Vui lòng chọn khung giờ', 400);
      if (Utils.isPast(body.date, body.time)) throw new ApiError('Khung giờ này đã qua, vui lòng chọn giờ khác', 400);
      const busy = MockServer.doctorBusySlots({ params: [doctor.id], query: new URLSearchParams(`date=${body.date}`), token });
      if (busy.includes(body.time)) throw new ApiError('Khung giờ này vừa có người đặt, vui lòng chọn giờ khác', 409);
      const patientClash = data.appointments.some((a) => a.status === 'booked' && a.patientId === patient.id && a.date === body.date && a.time === body.time);
      if (patientClash) throw new ApiError(`${patient.fullName} đã có lịch hẹn khác vào giờ này`, 409);
    }

    // Mã phiếu hẹn: AT + ngày + 4 số ngẫu nhiên (VD: AT2612051234)
    const code = `AT${body.date.replace(/-/g, '').slice(2)}${Utils.randomString(4, '0123456789')}`;
    const appointment = {
      ...body,
      id: Utils.genId('apt'),
      code,
      patientName: patient.fullName,
      status: 'booked',
      createdAt: new Date().toISOString(),
    };
    data.appointments.push(appointment);
    LocalDB.saveUserData(username, data);
    return appointment;
  },

  /** PATCH /api/appointments/:id/cancel – Hủy lịch hẹn */
  cancelAppointment({ params, token }) {
    const username = MockServer.requirePatient(token);
    const data = LocalDB.getUserData(username);
    const appointment = data.appointments.find((a) => a.id === params[0]);
    if (!appointment) throw new ApiError('Không tìm thấy lịch hẹn', 404);
    if (appointment.status !== 'booked') throw new ApiError('Lịch hẹn này đã khám xong hoặc đã hủy, không thể hủy nữa', 409);
    appointment.status = 'cancelled';
    appointment.cancelledAt = new Date().toISOString();
    LocalDB.saveUserData(username, data);
    return appointment;
  },

  /* ---------------- API LỊCH SỬ KHÁM ---------------- */

  /** GET /api/medical-history – Các lần khám cũ & đơn thuốc */
  listHistory({ token }) {
    const username = MockServer.requirePatient(token);
    return LocalDB.getUserData(username).history;
  },

  /* ---------------- API DÀNH CHO BÁC SĨ ---------------- */

  /** Duyệt lịch hẹn của mọi tài khoản bệnh nhân, gọi callback(username, data, appointment) */
  forEachAppointment(callback) {
    const users = LocalDB.getUsers();
    for (const username of Object.keys(users)) {
      if (users[username].role === 'doctor') continue;
      const data = LocalDB.getUserData(username);
      for (const appointment of data.appointments) {
        if (callback(username, data, appointment, users[username]) === true) return;
      }
    }
  },

  /**
   * GET /api/doctor/appointments – Toàn bộ lịch hẹn của bác sĩ đang đăng nhập,
   * kèm hồ sơ sức khỏe người bệnh (bệnh nền, dị ứng, lưu ý) và các lần khám trước.
   */
  doctorAppointments({ token }) {
    const doctorUser = MockServer.requireDoctor(token);
    const result = [];
    MockServer.forEachAppointment((username, data, appointment, owner) => {
      if (appointment.doctorId !== doctorUser.doctorId) return;
      // Hồ sơ hiện tại của người bệnh; nếu thành viên đã bị xóa thì chỉ còn tên trên phiếu hẹn
      const member = data.family.find((m) => m.id === appointment.patientId);
      const patient = member
        ? {
          fullName: member.fullName, relation: member.relation, gender: member.gender, dob: member.dob,
          height: member.height, weight: member.weight, bhyt: member.bhyt || (member.isOwner ? owner.bhyt : ''),
          diseases: member.diseases || [], customDiseases: member.customDiseases || [], notes: member.notes || '',
        }
        : { fullName: appointment.patientName, relation: '', gender: '', dob: '', height: '', weight: '', bhyt: '', diseases: [], customDiseases: [], notes: '' };
      result.push({
        ...appointment,
        patientKey: `${username}:${appointment.patientId}`, // Khóa duy nhất của 1 người bệnh trên toàn hệ thống
        patient,
        contact: { ownerName: owner.fullName, phone: owner.phone },
        history: data.history
          .filter((h) => h.patientId === appointment.patientId)
          .sort((a, b) => b.date.localeCompare(a.date)),
      });
    });
    return result;
  },

  /**
   * POST /api/doctor/appointments/:id/complete – Bác sĩ ghi kết quả khám.
   * body: { diagnosis, prescription: [{drug, usage, days}], advice, revisitDate }
   * Kết quả được lưu vào lịch hẹn VÀ thêm vào lịch sử khám của người bệnh (mục "Hẹn tái khám").
   */
  doctorCompleteAppointment({ params, body, token }) {
    const doctorUser = MockServer.requireDoctor(token);
    const diagnosis = String(body.diagnosis || '').trim();
    if (diagnosis.length < 3) throw new ApiError('Vui lòng nhập chẩn đoán', 400, 'dr-diagnosis');
    const prescription = (Array.isArray(body.prescription) ? body.prescription : [])
      .map((item) => ({
        drug: String(item.drug || '').trim(),
        usage: String(item.usage || '').trim(),
        days: Math.max(0, Math.min(365, parseInt(item.days, 10) || 0)),
      }))
      .filter((item) => item.drug);
    const advice = String(body.advice || '').trim();
    const revisitDate = body.revisitDate ? String(body.revisitDate) : null;
    if (revisitDate && (!/^\d{4}-\d{2}-\d{2}$/.test(revisitDate) || revisitDate <= Utils.todayISO())) {
      throw new ApiError('Ngày tái khám phải sau hôm nay', 400, 'dr-revisit-date');
    }

    let found = null;
    MockServer.forEachAppointment((username, data, appointment) => {
      if (appointment.id !== params[0]) return false;
      found = { username, data, appointment };
      return true;
    });
    if (!found || found.appointment.doctorId !== doctorUser.doctorId) throw new ApiError('Không tìm thấy lịch hẹn', 404);
    const { username, data, appointment } = found;
    if (appointment.status !== 'booked') throw new ApiError('Lịch hẹn này đã được xử lý trước đó', 409);

    Object.assign(appointment, {
      status: 'completed',
      completedAt: new Date().toISOString(),
      diagnosis, prescription, advice, revisitDate,
    });
    data.history.push({
      id: Utils.genId('his'),
      patientId: appointment.patientId,
      appointmentId: appointment.id,
      date: appointment.date,
      specialty: appointment.specialty || DOCTOR_INDEX[appointment.doctorId].specialty,
      doctorId: appointment.doctorId,
      diagnosis, prescription, advice, revisitDate,
    });
    LocalDB.saveUserData(username, data);
    return appointment;
  },
};

/* ---------------------------------------------------------------------
 * 9. LỚP GỌI API (Api) – mọi module chỉ giao tiếp dữ liệu qua đây
 * ------------------------------------------------------------------- */
const Api = {
  /** Token phiên đăng nhập hiện tại (chỉ lưu trong bộ nhớ) */
  token: null,

  /** Kết quả dò máy chủ (Promise<boolean>), chỉ dò 1 lần */
  serverCheck: null,

  /** Có dùng máy chủ thật hay không (theo API_CONFIG.USE_REAL_SERVER) */
  useServer() {
    if (API_CONFIG.USE_REAL_SERVER !== 'auto') return Promise.resolve(Boolean(API_CONFIG.USE_REAL_SERVER));
    if (!Api.serverCheck) {
      // Mở bằng file:// thì chắc chắn không có máy chủ
      if (typeof location === 'undefined' || location.protocol === 'file:') {
        Api.serverCheck = Promise.resolve(false);
      } else {
        Api.serverCheck = fetch(`${API_CONFIG.BASE_URL}/api/health`)
          .then((res) => (res.ok ? res.json() : {}))
          .then((json) => json?.data?.server === true)
          .catch(() => false);
      }
    }
    return Api.serverCheck;
  },

  /**
   * Gửi yêu cầu tới máy chủ.
   * @param {string} method - GET | POST | PUT | PATCH | DELETE
   * @param {string} path   - Đường dẫn API, ví dụ '/api/auth/login'
   * @param {object} body   - Dữ liệu gửi kèm (nếu có)
   * @returns {Promise<any>} Dữ liệu trả về; ném ApiError nếu thất bại
   */
  async request(method, path, body = null) {
    // Cách 1: Gọi máy chủ thật bằng fetch() (dữ liệu được ghi vào file trên máy chủ)
    if (await Api.useServer()) {
      try {
        const response = await fetch(API_CONFIG.BASE_URL + path, {
          method,
          headers: {
            'Content-Type': 'application/json',
            ...(Api.token ? { Authorization: `Bearer ${Api.token}` } : {}),
          },
          body: body ? JSON.stringify(body) : undefined,
        });
        const json = await response.json().catch(() => ({}));
        if (!response.ok) throw new ApiError(json.message || `Lỗi máy chủ (${response.status})`, response.status, json.field || null);
        return json.data ?? json;
      } catch (error) {
        // Lỗi nghiệp vụ từ máy chủ (sai mật khẩu, trùng tài khoản...) -> trả thẳng cho giao diện
        if (error instanceof ApiError) throw error;
        // Lỗi mạng (không kết nối được) -> chuyển sang cơ chế dự phòng localStorage
        console.warn('[API] Không kết nối được máy chủ, chuyển sang lưu trữ dự phòng localStorage:', error.message);
      }
    }

    // Cách 2 (dự phòng): Máy chủ giả lập lưu trên localStorage
    await Utils.sleep(API_CONFIG.MOCK_LATENCY_MS);
    // Sao chép sâu dữ liệu để tránh giao diện vô tình sửa trực tiếp dữ liệu "máy chủ"
    const payload = body ? JSON.parse(JSON.stringify(body)) : null;
    const result = MockServer.handle(method, path, payload, Api.token);
    return JSON.parse(JSON.stringify(result));
  },
};
