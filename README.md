# Nhịp Club · Fitness Club & PT ERP

Ứng dụng tiếng Việt cho lễ tân, quản lý, PT và hội viên. Dữ liệu được lưu trong PostgreSQL. Thời gian hiển thị theo Việt Nam và tiền dùng số nguyên VND.

## Chạy local trên Windows

Dùng Node 24.x, npm 11.x và PostgreSQL riêng cho dự án (đã thử với PostgreSQL 16). Tạo database trống `fitness_dev` bằng tài khoản có quyền migration. Từ thư mục gốc chạy trong PowerShell:

```powershell
npm.cmd ci
Copy-Item .env.example .env
```

Sửa `DATABASE_URL` cho đúng máy, đặt `DEMO_PASSWORD` ít nhất 10 ký tự. Giữ `NODE_ENV=development`, `DEMO_MODE=true` cho dữ liệu giả. Sau đó:

```powershell
npm.cmd run db:generate
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run dev
```

Mở http://127.0.0.1:5173. Swagger dev tại http://127.0.0.1:3100/api/docs. `PORT` chọn cổng API, `WEB_ORIGIN` là origin web chính xác được phép gửi yêu cầu xác thực. Khi dùng Vite proxy, web và cookie cùng origin.

## Nâng cấp bản local từ GĐ2 lên GĐ3

Từ thư mục gốc, với PostgreSQL local đang chạy và giữ nguyên file `.env` hiện tại:

```powershell
npm.cmd run db:generate
npm.cmd run db:migrate
npm.cmd run dev
```

Migration GĐ3 bổ sung lịch, hàng chờ và yêu cầu bảo lưu/chuyển nhượng. Không cần reset hoặc seed lại database hiện có. Nếu web đang chạy trong terminal khác, dừng phiên đó bằng Ctrl+C trước khi chạy lại. Tài khoản hội viên vào cổng riêng; giao diện nhân viên không thay đổi.

Nếu bản demo chưa có gói Sinh viên hoặc lớp Yoga tương lai, chạy `npm.cmd run db:seed -- --catalog-only` để bổ sung danh mục và lịch mẫu, không thay đổi tài khoản/hợp đồng.

## Nâng cấp từ GĐ3: trang chủ và vé ngày

- Trang công khai: `/` · Đăng nhập: `/dang-nhap` · Tổng quan riêng sau khi đăng nhập: `/tong-quan`.
- Chạy `npm.cmd run db:generate` rồi `npm.cmd run db:migrate`. Không reset database hiện có. Với bản demo đang chạy, `npm.cmd run db:seed -- --catalog-only` bổ sung và bật hiển thị các gói mẫu mà không đổi tài khoản hay hợp đồng.
- Vé gym 1 ngày có giá demo 50.000đ, hiệu lực đúng 24 giờ kể từ lúc thu tiền mô phỏng, chỉ tự tập tại chi nhánh bán. Không có quyền lớp nhóm/PT, không bảo lưu hay chuyển nhượng.
- Chỉ các gói được chọn **Hiện trên bảng giá công khai** mới xuất hiện cho khách. Hình phòng gym là minh họa; địa chỉ và giờ thật chưa được cấu hình.
- Quản lý phân công PT nhưng không có quyền đọc InBody. PT được phân công có thể nhập số đo và tạo giáo án; hội viên đọc hồ sơ của chính mình. Dùng dữ liệu mẫu khi demo.
- Báo cáo chi nhánh thống kê gói, lượt vào và số tiền đã thu mô phỏng; tải CSV theo bộ lọc. Không bao gồm dữ liệu InBody.


## Tài khoản giả

Tất cả dùng mật khẩu demo tự đặt trong `.env`. Seed lại cập nhật mật khẩu các tài khoản demo. Tài khoản nhân viên và hai hội viên trực thuộc Thủ Dầu Một. Quản trị viên có thể chuyển sang Quận 1 để kiểm tra phạm vi và trạng thái rỗng.

| Vai trò | Email |
| --- | --- |
| Quản trị toàn chuỗi | admin@club.example |
| Quản lý cơ sở | manager@club.example |
| Sales / lễ tân | sales@club.example |
| Huấn luyện viên | trainer@club.example |
| Hội viên Mai / Huy | member@club.example / member2@club.example |

## Kiến trúc

```mermaid
flowchart LR
  Web[React + Vite] -->|REST /api/v1| Nest[NestJS]
  Nest -->|Prisma và transaction| PG[(PostgreSQL)]
```

API giữ phiên truy cập ngắn hạn, cookie refresh HttpOnly có rotation và kiểm tra origin. Trình duyệt giữ access token trong bộ nhớ. API kiểm tra vai trò và chi nhánh khi đọc và ghi. Swagger chỉ mở ở development.

## Kiểm thử

Đặt `TEST_ADMIN_URL` trỏ tới PostgreSQL test cho phép CREATE DATABASE. Mỗi lượt integration và E2E tạo database ngẫu nhiên, migrate, seed rồi dọn đúng database của lượt đó. Playwright dùng Edge cài sẵn trên Windows, hoặc Chromium của Playwright. Có thể đặt `PLAYWRIGHT_EXECUTABLE` để chọn trình duyệt.

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run test:e2e
npm.cmd run build
```

## Demo mốc B

### Nâng cấp từ GĐ2 lên GĐ3

Dừng máy chủ dev, chạy lần lượt `npm.cmd ci`, `npm.cmd run db:generate`, `npm.cmd run db:migrate`, `npm.cmd run db:seed` rồi `npm.cmd run dev`. Giữ cấu hình trong `.env` của workspace. Hai migration mới bổ sung trạng thái đặt lớp, hàng chờ và yêu cầu thay đổi hợp đồng. Seed bổ sung gói Sinh viên 200.000 ₫/tháng và lớp thứ hai để thử đổi lịch.

Mở **Lịch tuần** để xử lý lịch hoặc **Yêu cầu gói tập** để bảo lưu và chuyển nhượng. Xem phần GĐ3 trong [kịch bản demo](docs/demo-script.md).

Lễ tân lập hợp đồng và thu tiền mô phỏng, hội viên lấy QR và đặt PT, huấn luyện viên đánh dấu đã dạy, hội viên xác nhận để số dư từ 10 xuống 9. Màn hình tiền công hiển thị một khoản cho buổi vừa hoàn tất. Quầy có thể quét webcam qua localhost hoặc dùng token thử trong demo. Ảnh của Mai và Huy là chân dung giả lập.

[Kịch bản demo và ảnh chụp](docs/demo-script.md) · [Quy tắc nghiệp vụ](docs/domain-rules.md) · [Sơ đồ dữ liệu](docs/data-model.md) · [Tiến độ](docs/progress.md)

Nếu dùng cụm portable đã tạo trong **workspace này**, sau khi khởi động lại Windows có thể bật lại cụm bằng lệnh sau rồi chạy `npm.cmd run dev`. Các bản clone mới dùng PostgreSQL đã cấu hình ở phần đầu.

```powershell
& ./.local/pg-portable/package/native/bin/pg_ctl.exe start -D .local/mvp-db/data -l .local/mvp-db/server.log -o '-h 127.0.0.1 -p 55433' -w
```
