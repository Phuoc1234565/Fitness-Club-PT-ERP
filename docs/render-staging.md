# Nhịp Club GĐ5 · Render staging
Nhánh này phục vụ frontend build sẵn và Nest API trên cùng origin HTTPS. Blueprint tạo một Web Service và một PostgreSQL thử nghiệm riêng tại Singapore, cả hai dùng plan Free. Không nhập database hoặc biến môi trường từ máy cá nhân; không dùng bản này cho giao dịch thật hay hồ sơ thật. Quyền kết nối database chỉ trong mạng riêng Render.

Tài khoản thử: admin@club.example và member@club.example. Mật khẩu khác nhau, do Render tạo. Chủ workspace xem mật khẩu ở trang Environment của dịch vụ, không đưa lên Git hoặc chia sẻ công khai. Đây chỉ là dữ liệu bảng giá và tài khoản giả; xử lý thanh toán giả lập bị khóa ở staging như GĐ5. Chỉ deploy thủ công, không tự đồng bộ khi đẩy commit.

Kiểm tra trang chủ, tải lại /dang-nhap, GET /api/v1/public/catalog (200), GET /api/v1/me khi chưa xác thực (401), đăng nhập và tải lại để xác minh phiên HTTPS hoạt động. Xem thêm docs/deployment.md.
