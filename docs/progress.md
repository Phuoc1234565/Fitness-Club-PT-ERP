# Tiến độ A và B

Workspace mới, Node 24 và npm 11. Kế hoạch triển khai:

1. Tạo workspace, cấu hình Windows, migration, seed hai cơ sở, đăng nhập và kiểm tra phạm vi vai trò.
2. Nối bán gói, thu tiền demo, lịch PT, QR, xác nhận và lớp nhóm với PostgreSQL.
3. Chạy lint, typecheck, unit, integration đồng thời, Playwright và build. Ghi lại kết quả thực tế.

## GĐ1 · Nền tảng

Đã tạo workspace NestJS/React, migration PostgreSQL, seed hai chi nhánh và sáu tài khoản đủ năm vai trò. Dashboard và menu dùng phạm vi người đăng nhập. API có xác thực phiên, kiểm tra quyền theo cơ sở và các giao dịch nền cho luồng MVP.

Đã chạy migrate và seed trên PostgreSQL 16 local, lint, typecheck, build, 3 unit test, integration kiểm tra quyền và Playwright đăng nhập quản lý, mở danh sách hội viên, tải lại và đăng xuất. Playwright phát hiện lỗi chuyển về tổng quan khi tải lại đường dẫn sâu. Đã sửa và chạy lại thành công. Bước kế tiếp là hoàn thiện giao diện giao dịch và kiểm chứng toàn bộ kịch bản ba tài khoản.

## GĐ2 · MVP quầy, hội viên và PT

Đã nối màn hình bán gói, hợp đồng chụp quyền lợi, thanh toán mô phỏng, phát/quét QR, lịch PT, xác nhận hai bên, công PT và đặt lớp Yoga. Khi quét thành công, quầy nhận tên và ảnh giả lập. Ảnh chụp từ trình duyệt nằm trong [kịch bản demo](demo-script.md).

| Kiểm tra đã chạy | Kết quả |
| --- | --- |
| `npm.cmd run db:generate`, `db:migrate`, `db:seed` | Áp hai migration, seed lại trên PostgreSQL 16 local. |
| `npm.cmd run lint`, `typecheck`, `build` | Thành công. Vite cảnh báo kích thước gói JS chính khoảng 557 kB trước gzip và chú thích trong thư viện Zod. |
| `npm.cmd test` | 3 unit và 5 kết quả integration thành công (gồm 3 bài con). Kiểm tra phân quyền, QR quá hạn và quét đồng thời, hợp đồng thu lặp, tranh suất cuối, PT trùng giờ, giờ liền kề và xác nhận hai lần. |
| `npm.cmd run test:e2e` | 2 kịch bản Playwright qua trên Edge. Ba tài khoản thực hiện bán gói, quét QR qua luồng video giả lập, từ chối dùng lại, đặt PT, đánh dấu đã dạy, xác nhận còn 9/10 và ghi đúng một khoản công. Có kiểm tra bàn phím, trạng thái rỗng/lỗi, tải lại, desktop và mobile 390/360 px. |
| `npm.cmd run dev` | Đã kiểm tra đăng nhập, đọc dữ liệu hai hội viên và hai gói, rồi đăng xuất qua Vite proxy tại cổng 5173. |

Test QR phát hiện sai lệch khi kết nối PostgreSQL dùng múi giờ mặc định của máy. Đã đặt múi giờ phiên của Prisma là UTC và chạy lại test với cụm PostgreSQL dùng múi giờ địa phương. Camera được kiểm thử bằng video chứa QR do ứng dụng tạo. Webcam vật lý cần thử tại quầy.

Mốc C tiếp theo gồm hàng chờ FIFO, lịch tuần, xử lý ngoại lệ, bảo lưu và chuyển nhượng. Mốc D gồm InBody/giáo án, đối soát, export, thông báo và tích hợp. Thanh toán hiện tại là mô phỏng.
