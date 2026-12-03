# Nhịp Club · Fitness Club & PT ERP

Ứng dụng tiếng Việt cho lễ tân, quản lý, PT và hội viên. Dữ liệu được lưu trong PostgreSQL. Thời gian hiển thị theo Việt Nam và tiền dùng số nguyên VND.

## GĐ9 · Ứng viên demo và kiểm tra tải lại phiên

Ứng viên `f6ee43e` chuyển refresh sang SharedWorker cùng origin để request tiếp tục qua lần tải lại. Kiểm thử Edge full-stack qua 17/17 ở lượt cuối. Ma trận lỗi kết nối, tải lại và hết hạn phiên qua 15/15 trên mỗi trình duyệt Edge và Chrome. Demo tĩnh qua 8/8 từ bản build sạch. Các lượt dừng sớm và phạm vi chưa thử được ghi trong biên bản tiến độ.

Để xem ứng viên tĩnh trên Windows, chạy `npm.cmd run build:showcase` và `npm.cmd run preview:showcase`, rồi mở [bước hội viên xác nhận](http://127.0.0.1:4178/#/xac-nhan). Quy trình đóng gói theo SHA, thẻ portfolio và cách quay lui nằm trong [bàn giao GĐ9](docs/release-gd9.md). Kịch bản và phạm vi GĐ8 nằm trong [bàn giao GĐ8](docs/release-gd8.md).

Để tái kiểm phiên trên PostgreSQL test riêng, chạy `npm.cmd run test:e2e -- showcase.spec.ts` cho ca gốc và `npm.cmd run test:e2e -- session-restore.spec.ts` cho ca tải lại liên tiếp, hết hạn và lỗi kết nối. Xem [kết quả theo môi trường](docs/progress.md#gđ9--nghiệm-thu-phiên-và-demo-tĩnh).

## GĐ8 · Demo portfolio độc lập

Khách có thể xem một lượt check-in, xác nhận buổi PT và đối chiếu một khoản tiền công bằng dữ liệu mẫu. Bản tĩnh chạy cả dưới thư mục con, không cần đăng nhập hay kết nối PostgreSQL.

```powershell
npm.cmd run build:showcase
npm.cmd run preview:showcase
```

Mở [preview local](http://127.0.0.1:4178/). Thư mục phát hành là **`apps/web/showcase/dist/`**. Hướng dẫn cài từ checkout mới, kiểm thử, ảnh desktop/mobile và quy trình phát hành nằm trong [bàn giao GĐ8](docs/release-gd8.md).

## GĐ7 · Hai lối trải nghiệm

Từ trang chủ, chọn **Xem demo** để theo một buổi tập qua năm bước tại `/demo`. Có thể chia sẻ đường dẫn đến từng bước, ví dụ `/demo/tien-cong`. Trang này dùng dữ liệu minh họa công khai ngay trong trình duyệt.

Người có lời mời đăng nhập tại `/dang-nhap` để dùng QR ngắn hạn, ghi nhận buổi đã dạy và đối chiếu tiền công trên PostgreSQL riêng. Hợp đồng trải nghiệm được dựng sẵn. Người vận hành cấp mật khẩu riêng cho từng tài khoản. [Kịch bản trải nghiệm](docs/demo-script.md) · [Chuẩn bị bản phát hành GĐ7](docs/release-gd7.md)

## Trải nghiệm demo GĐ6

Trong năm phút, bạn có thể dùng QR vào cửa bằng vé gym, xác nhận một buổi PT để thấy số dư từ 10 còn 9, nhận suất Yoga từ hàng chờ và đối soát khoản thu tháng trước. Bắt đầu với [runbook Windows cho database demo mới](docs/portfolio-windows.md), sau đó mở [kịch bản theo vai trò](docs/demo-script.md). Dữ liệu, số đo và giao dịch đều là giả lập.

<img src="docs/images/gd6-trang-hoi-vien.png" width="300" alt="Cổng hội viên trên điện thoại với gói PT còn 10 buổi, lịch Yoga và nút mở QR">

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

## Nâng cấp từ GĐ3: hoàn thiện GĐ4

- Trang công khai: `/` · Đăng nhập: `/dang-nhap` · Tổng quan riêng sau khi đăng nhập: `/tong-quan`.
- Dừng phiên dev cũ rồi chạy `npm.cmd ci`, `npm.cmd run db:generate`, `npm.cmd run db:migrate` và `npm.cmd run dev`. Không reset hoặc chạy full seed với database hiện có. Nếu cần gói/lớp mẫu và PT Gym demo, dùng `npm.cmd run db:seed -- --catalog-only --demo-gym-coach`; không đổi mật khẩu hay hợp đồng cũ.
- Vé gym 1 ngày có giá demo 50.000đ, hiệu lực đúng 24 giờ kể từ lúc thu tiền mô phỏng, chỉ tự tập tại chi nhánh bán. Không có quyền lớp nhóm/PT, không bảo lưu hay chuyển nhượng.
- Chỉ các gói được chọn **Hiện trên bảng giá công khai** mới xuất hiện cho khách. Hình phòng gym là minh họa; địa chỉ và giờ thật chưa được cấu hình.
- Quản lý phân công PT nhưng không có quyền đọc InBody. PT được phân công có thể nhập số đo và tạo giáo án; hội viên đọc hồ sơ của chính mình. Dùng dữ liệu mẫu khi demo.
- Báo cáo chi nhánh thống kê gói, lượt vào, thu/hoàn/thu ròng và tỷ lệ gia hạn. Tải CSV, Excel hoặc PDF cùng bộ lọc, không có InBody. Hội viên và nhân viên đủ quyền tải PDF thông tin hợp đồng ở **Gói tập** hoặc **Hợp đồng**.
- Lễ tân thu mô phỏng sinh hoa hồng lũy tiến: 3% của 10 triệu VND đầu theo tháng và chi nhánh, 5% của phần vượt, làm tròn xuống theo giao dịch. Chỉ ghi với giao dịch mới, không hồi tố. PT vẫn ghi tiền công sau xác nhận hai bên. Quản lý vào **Đối soát** để lập kỳ tháng đã kết thúc, duyệt và ghi chi trả; thao tác không chuyển tiền. Hoàn tiền toàn bộ gói demo chưa dùng trong 24 giờ tạo bút toán âm theo đúng hoa hồng gốc; không xóa giao dịch.
- **Thông báo** gửi nội bộ cho hội viên khi lịch PT hoặc lớp đã đặt còn tối đa 60 phút. PostgreSQL giữ dữ liệu chống gửi lặp; Socket.IO báo thay đổi ở hộp tin và màn quầy, sau đó trình duyệt tải lại dữ liệu qua API. Không gửi email.
- Không cần Redis để chạy demo. Nếu có Redis 6.2+ riêng cho môi trường này, thêm `REDIS_URL=redis://127.0.0.1:6379/0` vào `.env` để chạy BullMQ; không chia sẻ Redis DB giữa môi trường. Khi không cấu hình hoặc Redis lỗi, tác vụ kiểm tra qua PostgreSQL mỗi 30 giây. Socket.IO hiện chạy một instance; deploy sau này cần reverse proxy chuyển cả WebSocket `/api/socket.io` cùng origin.
- Chưa tích hợp thanh toán thật. Chỉ dùng dữ liệu giả khi demo; chưa dùng hồ sơ InBody thật.


## GĐ5 · Thanh toán giả lập và staging

Từ checkout GĐ4, chạy `npm.cmd run db:generate`, `npm.cmd run db:migrate` rồi `npm.cmd run dev`. Không cần seed lại. Trong **Hợp đồng**, lễ tân có thể thu mô phỏng tại quầy hoặc tạo yêu cầu giả lập offline. Yêu cầu có hiệu lực 15 phút. API xác minh thông báo đã ký rồi mới ghi thu, kích hoạt và tính hoa hồng. Trang kết quả có thể mở lại bằng cùng tài khoản.

Seed và các thao tác mô phỏng chỉ mở khi bật demo trong dev/test. Chưa cấu hình nhà cung cấp thanh toán. Quy trình build, migrate, kiểm tra WebSocket và quay lui nằm trong [hướng dẫn staging](docs/deployment.md). CI dùng PostgreSQL riêng và chạy cả Playwright.

## Tài khoản giả

Các tài khoản được tạo lần đầu với `DEMO_PASSWORD` do bạn đặt. Khi nạp lại, tài khoản giữ mật khẩu hiện có. Tài khoản nhân viên và hai hội viên trực thuộc Thủ Dầu Một. Quản trị viên có thể chuyển sang Quận 1 để kiểm tra phạm vi và trạng thái rỗng.

| Vai trò | Email |
| --- | --- |
| Quản trị toàn chuỗi | admin@club.example |
| Quản lý cơ sở | manager@club.example |
| Sales / lễ tân | sales@club.example |
| Huấn luyện viên / PT Gym mẫu | trainer@club.example / gymcoach@club.example |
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

Để chạy riêng nghiệm thu GĐ5 trên database tạm mới mỗi lần:

```powershell
npm.cmd run test:integration -- payment-requests.test.ts
npm.cmd run test:integration -- staging.test.ts
npm.cmd run test:e2e -- offline-payment.spec.ts
```

## Demo mốc B

### Lịch tuần và thao tác gói tập

Mở **Lịch tuần** để xử lý lịch hoặc **Yêu cầu gói tập** để bảo lưu và chuyển nhượng. Xem phần GĐ3 trong [kịch bản demo](docs/demo-script.md).

Lễ tân lập hợp đồng và thu tiền mô phỏng, hội viên lấy QR và đặt PT, huấn luyện viên đánh dấu đã dạy, hội viên xác nhận để số dư từ 10 xuống 9. Màn hình tiền công hiển thị một khoản cho buổi vừa hoàn tất. Quầy có thể quét webcam qua localhost hoặc dùng token thử trong demo. Ảnh của Mai và Huy là chân dung giả lập.

[Kịch bản demo và ảnh chụp](docs/demo-script.md) · [Quy tắc nghiệp vụ](docs/domain-rules.md) · [Sơ đồ dữ liệu](docs/data-model.md) · [Tiến độ](docs/progress.md)

Nếu dùng cụm portable đã tạo trong **workspace này**, sau khi khởi động lại Windows có thể bật lại cụm bằng lệnh sau rồi chạy `npm.cmd run dev`. Các bản clone mới dùng PostgreSQL đã cấu hình ở phần đầu.

```powershell
& ./.local/pg-portable/package/native/bin/pg_ctl.exe start -D .local/mvp-db/data -l .local/mvp-db/server.log -o '-h 127.0.0.1 -p 55433' -w
```
