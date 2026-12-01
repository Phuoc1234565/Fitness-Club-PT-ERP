# Demo MVP trong 5 phút

Dùng ba phiên trình duyệt riêng cho lễ tân, hội viên Mai và PT Khánh. Mỗi phiên có cookie riêng. Chọn cơ sở Thủ Dầu Một.

1. Đăng nhập bằng `sales@club.example`. Vào **Hợp đồng**, chọn Mai Nguyễn và gói **PT cá nhân · 10 buổi**, lập hợp đồng, nhấn **Thu tiền mô phỏng**. Tải lại trang để thấy hợp đồng đã lưu. Có thể dùng **Tạo gói tập mới** nếu muốn tự đặt giá và quyền lợi.
2. Đăng nhập bằng `member@club.example`. Mở **QR của tôi**. Tại **Quầy check-in**, bật camera và quét mã. Khi chạy local demo có thể dán token thử. Quầy hiển thị tên hội viên và kết quả vào cửa. Mở **Gói của tôi** để xem 10/10 buổi.
3. Hội viên mở **Lịch PT** và chọn một giờ ngày mai trong ca 06:00–22:00, ví dụ 10:00. Mỗi buổi kéo dài 60 phút. Thử đặt lại cùng giờ để xem thông báo trùng. Lúc này gói còn 10 buổi, đang giữ 1 và có thể đặt thêm 9.
4. Đăng nhập bằng `trainer@club.example`. Mở **Lịch PT**, dùng **Mô phỏng đã dạy** để tua qua thời gian buổi tập trong demo. Khi đã qua giờ kết thúc, dùng **Đánh dấu đã dạy**.
5. Hội viên tải lại **Lịch PT** rồi nhấn **Xác nhận đã tập**. Mở **Gói của tôi** để thấy 9/10 buổi. Trong phiên PT, mở **Tiền công PT** để thấy đúng một khoản 150.000 ₫. Mỗi lần xác nhận được bảo vệ bằng giao dịch và khóa theo buổi.
6. Mở **Lớp nhóm** và đặt Yoga. Để thử hai người tranh suất cuối, bán thêm gói có quyền lớp nhóm cho Huy. Integration test thực hiện hai yêu cầu cùng lúc trên PostgreSQL riêng.

## Ảnh từ luồng Playwright

![Hợp đồng giả lập tại quầy](images/hop-dong.png)

![Gói tập trên màn hình hội viên](images/goi-hoi-vien.png)
