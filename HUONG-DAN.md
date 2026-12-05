# An Tâm Health – Hướng dẫn chạy

## Cách 1: Chạy thử nhanh (không lưu file)
Nhấp đúp `index.html`. Dữ liệu chỉ lưu trong trình duyệt của máy đó.

## Cách 2: Chạy có máy chủ – tài khoản được LƯU VÀO FILE
1. Cài Node.js bản LTS tại https://nodejs.org (chỉ cần cài 1 lần).
2. Mở thư mục `lamweb`, bấm vào thanh địa chỉ của File Explorer, gõ `cmd` rồi Enter.
3. Gõ lệnh:
   ```
   node server.js
   ```
4. Mở trình duyệt vào **http://localhost:3000**
   Dưới nút Đăng nhập sẽ hiện chữ xanh: "Đã kết nối máy chủ – tài khoản được lưu vào file trên máy chủ".

Dữ liệu được lưu tại:
| File | Nội dung |
|---|---|
| `data/database.json` | Tất cả tài khoản (mật khẩu đã mã hóa), hồ sơ gia đình, lịch hẹn |
| `data/emails.log` | Mật khẩu khôi phục khi ai đó bấm "Quên mật khẩu" (chưa có máy chủ email thật nên ghi vào đây để bạn chuyển cho họ) |

Tắt máy chủ: nhấn `Ctrl + C` trong cửa sổ cmd. Bật lại thì dữ liệu vẫn còn.
Sao lưu: chép thư mục `data` sang chỗ khác.

## Tài khoản dùng thử
| Vai trò | Tên tài khoản | Mật khẩu |
|---|---|---|
| Bệnh nhân | `admin` | `admin123` |
| Bệnh nhân | `lethihong` | `hong2024` |
| Bác sĩ Nhi (có sẵn 2 bệnh nhân chờ khám) | `bs.lananh` | `bacsi123` |
| Bác sĩ Tim mạch (có sẵn 1 bệnh nhân chờ khám) | `bs.thang` | `bacsi123` |
| 13 bác sĩ còn lại | `bs.minh`, `bs.ha`, `bs.hung`, `bs.nam`, `bs.khoa`, `bs.mai`, `bs.hanh`, `bs.trang`, `bs.tai`, `bs.anh`, `bs.long`, `bs.son`, `bs.ngoc` | `bacsi123` |

Danh sách nằm trong `js/accounts.js`. Đăng ký trên web luôn tạo tài khoản **bệnh nhân**; tài khoản bác sĩ chỉ tạo được trong file này.

## Quy trình khám bệnh (bệnh nhân ↔ bác sĩ)
1. Bệnh nhân đặt lịch (khám tại viện / tái khám / tư vấn từ xa) và chọn bác sĩ.
2. Bác sĩ đăng nhập → tab **Lịch khám** thấy bệnh nhân chờ khám, lý do khám, dị ứng, bệnh nền.
   Bấm **Xem hồ sơ** để xem tuổi, BMI, liên hệ, lịch sử khám và đơn thuốc cũ.
3. Bác sĩ bấm **Ghi kết quả khám**: nhập chẩn đoán, kê đơn, lời dặn, hẹn tái khám.
   Hệ thống tự cảnh báo thuốc nguy hiểm với người bệnh (dị ứng Penicillin, thiếu men G6PD, đang dùng thuốc chống đông, hen, mang thai, trẻ em dùng aspirin).
4. Bệnh nhân vào **Lịch hẹn → Đã qua** hoặc **Hẹn tái khám** thấy chẩn đoán, đơn thuốc và đặt tái khám nhanh.

Muốn thử lại từ đầu: tắt máy chủ, xóa thư mục `data` rồi chạy lại (nếu mở bằng nhấp đúp `index.html`: F12 → Console → gõ `localStorage.clear()` → tải lại trang).

## Đưa lên mạng cho người khác dùng
Trang web cần chạy `server.js` thì mới lưu được file, nên **Netlify / GitHub Pages không dùng được** cho phần lưu tài khoản.

**A. Chạy trên máy của bạn + mở đường hầm công khai (miễn phí, dữ liệu nằm trên máy bạn)**
1. Chạy `node server.js` như trên.
2. Cài Cloudflare Tunnel (`cloudflared`), mở thêm 1 cửa sổ cmd và gõ:
   ```
   cloudflared tunnel --url http://localhost:3000
   ```
3. Lệnh sẽ in ra một link `https://....trycloudflare.com` – gửi link này cho người khác.
   Máy bạn phải bật và cửa sổ cmd phải mở thì người khác mới vào được.

**B. Thuê dịch vụ chạy Node.js (Render, Railway, VPS...)**
Đưa code lên GitHub (thư mục `data/` đã được `.gitignore` loại ra), rồi tạo dịch vụ với lệnh chạy `npm start`.
Lưu ý: gói miễn phí của các dịch vụ này thường **xóa file khi khởi động lại**, nên cần gắn thêm ổ đĩa lưu trữ (persistent disk) cho thư mục `data/`, nếu không tài khoản sẽ mất.

## Lưu ý bảo mật khi để công khai
- `data/database.json` chứa CCCD, BHYT, địa chỉ của người dùng – không gửi file này cho ai, không đưa lên GitHub.
- Tài khoản dùng sẵn trong `js/accounts.js` (`admin/admin123`, bác sĩ `bacsi123`...) ai cũng thấy mật khẩu – **bắt buộc đổi hoặc xóa trước khi cho người khác dùng**, nếu không ai cũng đăng nhập được tài khoản bác sĩ và xem hồ sơ bệnh nhân. Muốn bỏ: xóa file đó và dòng `<script src="js/accounts.js">` trong `index.html`, rồi xóa thư mục `data` để tạo lại.
- Đây là bản demo học tập; hệ thống y tế thật cần HTTPS, cơ sở dữ liệu thật, gửi email thật và tuân thủ quy định bảo vệ dữ liệu cá nhân.
