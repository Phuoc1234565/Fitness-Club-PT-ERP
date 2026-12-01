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

Xem [tiến độ](docs/progress.md) cho phạm vi từng mốc.
