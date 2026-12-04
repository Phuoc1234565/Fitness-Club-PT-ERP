# Phục hồi PostgreSQL trên fixture GĐ10

**Mục tiêu đề xuất cho lab** là RTO tối đa 5 phút từ lúc bắt đầu phục hồi tới khi nghiệp vụ đạt và RPO tối đa 15 phút. Đây là mốc so sánh cho cụm cục bộ dùng dữ liệu giả. Số đo của lượt chạy nằm trong [biên bản GĐ10](gd10-evidence.md).

### Chạy trên Windows

1. Dùng Node 24, npm 11, các dependency theo lockfile, PostgreSQL test cho phép tạo database và `pg_dump`, `pg_restore` tương thích trên PATH. Dùng `pg_dump --version`, `pg_restore --version` để kiểm. Trong terminal riêng, đặt `TEST_ADMIN_URL` tới database quản trị `postgres` trên **127.0.0.1 của cụm test được chỉ định**. Giữ thông tin kết nối trong môi trường. Lệnh từ chối host khác hoặc URL có query.
2. Từ gốc repo chạy `npm.cmd run db:generate` và `npm.cmd run test:recovery`. Harness tạo DB nguồn với hậu tố ngẫu nhiên, xác minh `current_database()`, migrate, provision năm tài khoản giả với mật khẩu ngẫu nhiên và lịch PT có thể xác nhận. Bộ fixture chưa có phiên đang mở khi chụp backup.
3. Harness chụp số dư hợp đồng, mã và trạng thái lịch PT, lớp và tiền công, rồi ghi giao dịch mốc A. Sau khi DB báo đã ghi A, harness dùng `pg_dump -Fc`. Nó ghi SHA-256, tạo bản sao để đọc lại, ghi giao dịch mốc B trên nguồn, rồi đánh dấu thời điểm sự cố mô phỏng. Nguồn được giữ nguyên sau thời điểm đó.
4. Đồng hồ phục hồi bắt đầu trước khi so checksum của bản sao và cấp đích. Chỉ khi tạo được DB mới từ `template0`, xác minh tên DB và xác minh schema public trống, harness mới dùng `pg_restore --single-transaction --exit-on-error --no-owner --no-acl`. Khi checksum hoặc bất kỳ bước nào lỗi, lệnh kết thúc lỗi. Chạy lại tạo tên và thư mục tạm mới.
5. So snapshot nghiệp vụ nguồn/đích, kiểm A có, B thiếu, rồi khởi động Nest trên DB đích. Smoke đăng nhập theo từng vai trò. Check-in QR vẫn 10/10, PT đánh dấu đã dạy vẫn 10/10, hội viên xác nhận hai lần còn 9/10, quản lý thấy một dòng công 150.000 ₫ cho đúng lịch đó. Đồng hồ dừng sau khi toàn bộ kiểm tra qua. Thời gian này gồm cả khởi động API.
6. Ghi checksum, số giao dịch mốc thiếu và khoảng thời gian từ khi A được xác nhận tới sự cố. Trên fixture đứng yên ngoài hai mốc, đây là phép đo khoảng mất dữ liệu có đối chứng. Chưa đo hệ thống có giao dịch đồng thời hoặc lịch backup định kỳ.

Archive, bản sao dùng restore và `SHA256SUMS` nằm trong thư mục `nhip-gd10-*` mới ở thư mục tạm của người vận hành. Lệnh in vị trí kho và tên hai DB. Giữ kho ở phạm vi tài khoản lab, vì dump chứa cả giá trị băm. SHA-256 giúp phát hiện bản sao thay đổi khi đối chiếu, không cung cấp mã hóa. Giữ nguồn, đích và kho để kiểm đối chứng. Khi hết thời hạn lưu, người vận hành chọn đúng tài nguyên của lượt chạy để xử lý theo quyết định của chủ đợt thử.
