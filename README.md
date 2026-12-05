# An Tâm Health

Ứng dụng web đặt lịch khám bệnh viện (HTML5 + CSS3 + JavaScript thuần, không framework).

## Tính năng
- **Bệnh nhân:** đăng ký / đăng nhập / quên mật khẩu, đặt khám tại viện, hẹn tái khám, tư vấn từ xa (video/chat), khám & chăm sóc tại nhà.
- **Hồ sơ gia đình:** tự tính tuổi, nhóm tuổi, BMI; chọn bệnh nền theo nhóm Trẻ em / Người lớn / Người cao tuổi.
- **Cấp cứu 115:** nút đỏ cố định, gọi 115, sơ cứu cá nhân hóa theo bệnh nền của từng người, hướng dẫn CPR có nhịp đếm.
- **Bác sĩ:** xem lịch khám & hồ sơ sức khỏe người bệnh, ghi chẩn đoán, kê đơn (tự cảnh báo thuốc xung đột với dị ứng / bệnh nền), hẹn tái khám.

## Chạy thử
- **Nhanh:** mở `index.html` bằng trình duyệt (dữ liệu lưu trong trình duyệt).
- **Có máy chủ (lưu tài khoản vào file `data/database.json`):** cần Node.js ≥ 18
  ```bash
  node server.js
  ```
  rồi mở http://localhost:3000

Hướng dẫn chi tiết, tài khoản dùng thử và cách đưa lên mạng: xem [HUONG-DAN.md](HUONG-DAN.md).

## Tài khoản dùng thử
| Vai trò | Tài khoản | Mật khẩu |
|---|---|---|
| Bệnh nhân | `admin` | `admin123` |
| Bác sĩ | `bs.lananh` | `bacsi123` |

> Đây là bản demo học tập. Tài khoản dùng thử nằm công khai trong `js/accounts.js` – đổi hoặc xóa trước khi cho người thật sử dụng.
