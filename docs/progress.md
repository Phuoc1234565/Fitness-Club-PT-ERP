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


## GĐ3 · Vận hành chi nhánh

Đã có lịch tuần, hàng chờ có giữ suất 10 phút, đổi/hủy lịch, ghi nhận vắng mặt, duyệt bảo lưu và chuyển nhượng. Cổng hội viên tách khỏi bố cục nhân viên. Mốc này ở commit `b3fe17e` (nhánh main).

## GĐ4 · Trang khách, vé ngày, tiến độ và vận hành

- Khách xem danh mục không cần đăng nhập; chỉ gói được công bố mới trả ra từ API. Có lựa chọn gói tại quầy, chưa có quy trình thanh toán thật. Chi nhánh và giá hiện là bản demo; giờ, địa chỉ và ảnh thật chưa cung cấp.
- Lễ tân có thể tạo hội viên và bán vé. Vé ngày giới hạn 24 giờ từ lúc thu tiền mô phỏng và chỉ tự tập tại cơ sở bán; kiểm tra bằng quyền hợp đồng ở API, không chỉ dựa vào chữ trên website.
- Hai migration mới: `202612020004_public_catalog_day_pass` và `202612020005_member_progress`. Đã áp lên cơ sở dữ liệu local mà không reset.
- Hội viên xem lịch sử chỉ số, biểu đồ cân nặng và giáo án riêng; PT truy cập sau khi quản lý phân công. Quản lý chỉ phân công, không đọc số đo. Chỉ dùng dữ liệu giả cho demo; cần đánh giá quyền riêng tư, mã hóa và lưu trữ trước khi dùng dữ liệu thật.
- Báo cáo bổ sung hoàn tiền, thu ròng và tỷ lệ gia hạn theo nhóm gói đã hết hạn ít nhất 30 ngày. Xuất CSV/XLSX/PDF và PDF thông tin hợp đồng có phân quyền.
- Đối soát tháng cho Sales và PT, ghi dấu chính sách, bút toán hoàn tiền đối ứng và nhật ký duyệt/ghi chi trả. Giao dịch mô phỏng, không dùng cổng thanh toán thật.
- Hộp thông báo hội viên, nhắc lớp/PT tối đa 1 giờ trước giờ tập, Socket.IO báo thay đổi cho chính hội viên hoặc quầy cùng chi nhánh. BullMQ là tùy chọn với Redis; mặc định chạy được bằng PostgreSQL.
- Hướng dẫn thử: [kịch bản demo](demo-script.md).


Đã chạy lint, typecheck, build, 3 unit test và 15 kết quả integration PostgreSQL (tính các bài con). Cả 8 kịch bản Playwright trên Edge đã qua, gồm ca đăng ký khách mới ở quầy, kích hoạt vé và mở QR chạy riêng. Đã mở lại trang local ở 1366 px và 390 px.

## GĐ5 · Thanh toán offline và chuẩn bị staging

Điểm đầu là main tại `72144bb`, workspace sạch. Đã đọc Super Prompt, README, progress, domain-rules, data-model và demo-script. Không có AGENTS.md. Ghi chú “mốc sau” trong data-model đã được cập nhật theo chức năng GĐ3–4 thực tế.

- Lễ tân có thể thu tại quầy hoặc tạo yêu cầu giả lập từ hợp đồng chờ thu. Adapter nội bộ xác thực HMAC, mã yêu cầu, mã giao dịch, hợp đồng, số tiền và VND. Yêu cầu có hạn 15 phút. Trang quay về lấy trạng thái qua API có phân quyền.
- Một transaction giữ khóa theo hợp đồng và tài chính chi nhánh, ghi sự kiện, khoản thu, hạn gói, audit và hoa hồng Sales nếu đủ điều kiện. Có kiểm thử thông báo đến muộn, gửi đồng thời, sửa URL, sai chữ ký/số tiền/tiền tệ/hợp đồng/mã giao dịch, hết hạn theo đồng hồ và tranh thu với quầy.
- Migration `202612020007_offline_payment_requests` chỉ bổ sung bảng, enum và ràng buộc mới. Bài thử nâng cấp dựng lại schema GĐ4 có lịch sử thu, hoàn và hoa hồng giả, áp SQL GĐ5 rồi so toàn bộ dòng trước/sau trên tám bảng.
- Staging/production kiểm tra cấu hình trước khi mở API. CI dùng PostgreSQL 16 riêng. Bộ test tạo database ngẫu nhiên cho từng suite và chỉ lấy cấu hình Redis từ TEST_REDIS_URL. Cách build, kiểm tra và quay lui nằm trong [hướng dẫn triển khai](deployment.md).

Trên Windows, lint, typecheck, build và npm test đã qua. Lượt npm test cuối ghi nhận 3 unit và 23 kết quả integration, tính cả bài con và bài nâng cấp dữ liệu. Cả 10 kịch bản Playwright đã qua trên Edge, gồm bốn trạng thái thanh toán, tải lại URL quay về, quét QR bằng video, xác nhận PT 10 → 9, hàng chờ, bảo lưu/chuyển nhượng và xuất báo cáo. Kiểm thử nền xác nhận PostgreSQL tự gửi nhắc lịch khi không có Redis.

Lượt đầu gặp lỗi quyền tạo tiến trình con của sandbox Windows. Khi chạy lại với quyền mở Prisma/Vite/Edge, test hàng chờ GĐ3 bộc lộ phép so thứ tự UUID ngẫu nhiên sau khi queuedAt đã về null. Đã đổi thành kiểm tra trạng thái theo danh tính từng hội viên. Một lượt quét camera video quá thời gian, ca này đã qua khi chạy lại với cùng phép kiểm. Test giao diện thanh toán dùng combobox theo tên truy cập của trình duyệt.

Chưa chạy BullMQ trên Redis test riêng, CI trên GitHub hoặc reverse proxy HTTPS của staging. Chưa có nhà cung cấp sandbox. Không thực hiện giao dịch thật. Vite build còn cảnh báo kích thước chunk và chú thích thư viện.
