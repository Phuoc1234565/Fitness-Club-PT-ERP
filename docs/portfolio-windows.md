# Chạy Nhịp Club GĐ6 trên Windows

## Tạo database dành riêng cho buổi demo

Dùng PowerShell tại thư mục gốc của checkout, Node 24.x, npm 11.x và PostgreSQL 16. Trên PostgreSQL **test** của bạn, dùng pgAdmin hoặc `createdb` để tạo database trống, ví dụ `fitness_gd6_buoi1`. Nếu tên đã tồn tại, chọn hậu tố khác. Cấp cho tài khoản kết nối quyền migration trên database mới. Một buổi demo có thể tiếp tục trên cùng database sau khi đóng trình duyệt.

Ví dụ với bộ công cụ PostgreSQL trong PATH, nhập đúng cổng và tài khoản của cụm test local. `createdb` yêu cầu mật khẩu qua lời nhắc.

```powershell
$testPort = Read-Host 'Cổng PostgreSQL test trên 127.0.0.1'
$testRole = Read-Host 'Tài khoản PostgreSQL test có quyền tạo database'
createdb --host 127.0.0.1 --port $testPort --username $testRole --password --maintenance-db postgres fitness_gd6_buoi1
if ($LASTEXITCODE) { throw 'Chưa tạo được database demo mới' }
```

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd ci
```

Nếu checkout đã có dependencies đúng theo lockfile, có thể dùng lại. Trong phiên PowerShell riêng hoặc tệp cấu hình local, đặt các biến sau. Biến của tiến trình được ưu tiên hơn giá trị trong tệp.

| Biến | Cấu hình |
| --- | --- |
| DATABASE_URL | Kết nối tới database demo mới trên máy test, tên bắt đầu bằng `fitness_gd6_`. |
| NODE_ENV, DEMO_MODE | `development` và `true`. |
| DEMO_PASSWORD | Mật khẩu tự chọn riêng cho tài khoản giả, ít nhất 10 ký tự. |
| WEB_ORIGIN, PORT | `http://127.0.0.1:5173` và `3100`. |
| TEST_ADMIN_URL | Kết nối quản trị trên PostgreSQL test cho phép tạo database tạm. Bộ test tạo tên ngẫu nhiên và dọn đúng database của từng suite. |
| REDIS_URL, TEST_REDIS_URL | Để trống khi dùng bộ nhắc PostgreSQL. |

Xác nhận đúng host, cổng và tên database **trước khi chạy migration**. Lệnh dưới chỉ hiện đích kết nối. Nếu sai, dừng và sửa cấu hình.

```powershell
node -r dotenv/config -e "const u=new URL(process.env.DATABASE_URL); console.log(u.hostname,u.port||5432,u.pathname); if (!/^\/fitness_gd6_[a-z0-9_]+$/.test(u.pathname)) process.exit(1)"
if ($LASTEXITCODE) { throw 'Kiểm tra lại database GĐ6' }
npm.cmd run db:generate
if ($LASTEXITCODE) { throw 'Lỗi tạo Prisma Client' }
npm.cmd run db:migrate
if ($LASTEXITCODE) { throw 'Lỗi migration' }
npm.cmd run db:portfolio
if ($LASTEXITCODE) { throw 'Lỗi nạp dữ liệu GĐ6' }
npm.cmd run dev
```

Mở [Nhịp Club local](http://127.0.0.1:5173/) hoặc [màn hình đăng nhập](http://127.0.0.1:5173/dang-nhap). Dùng các hồ sơ trình duyệt riêng để giữ phiên quầy, hội viên và PT. Mật khẩu lần tạo đầu lấy từ `DEMO_PASSWORD`. Thêm hậu tố `@club.example` vào các tên sau.

| Tên | Vai trò và dữ liệu khởi đầu |
| --- | --- |
| member | Mai có 10 buổi PT và giữ suất Yoga nền tảng. Khánh được phân công xem số đo giả của Mai. |
| member2 | Huy có thẻ gym tháng, được vào cửa và đặt lớp. Lịch sử có vé ngày đã hết hạn. |
| sales | Tra tên hội viên, lập hợp đồng và quét QR tại Thủ Dầu Một. |
| trainer, gymcoach | Khánh phụ trách Yoga và hồ sơ của Mai. Quân phụ trách gym. Có thể đặt buổi 60 phút lúc 10 giờ ngày mai theo giờ Việt Nam. |
| manager | Xem buổi PT cần theo dõi, báo cáo và đối soát ở Thủ Dầu Một. |
| admin | Chuyển giữa Thủ Dầu Một và Quận 1 để so sánh phạm vi hai cơ sở. |

Chạy lại `db:portfolio` trên database này để bổ sung danh mục/lịch mẫu sắp tới khi cần. Mật khẩu, gói đã dùng, lượt đặt/hủy, bút toán và số đo đã ghi được giữ nguyên. Để trình diễn lại đúng từ 10/10, tạo database demo mới và làm lại các bước trên. GĐ6 dùng schema GĐ5.

## Nghiệm thu

Kiểm tra host và cổng của `TEST_ADMIN_URL` như với `DATABASE_URL`. Bộ test chỉ dùng PostgreSQL test được chỉ định và tự sinh mật khẩu cho từng suite.

```powershell
node -r dotenv/config -e "const u=new URL(process.env.TEST_ADMIN_URL); console.log(u.hostname,u.port||5432,u.pathname)"
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
npm.cmd test
npm.cmd run test:e2e
```

Để chạy riêng, dùng `npm.cmd run test:integration -- portfolio.test.ts`, `npm.cmd run test:e2e -- demo.spec.ts`, `npm.cmd run test:e2e -- day-pass-counter.spec.ts` hoặc `npm.cmd run test:e2e -- calendar.spec.ts`. Playwright dùng Edge trên Windows. Nếu dùng Chromium do Playwright quản lý, chuẩn bị bằng `npx.cmd --no-install playwright install chromium`.
