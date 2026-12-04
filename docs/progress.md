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

## GĐ6 · Demo portfolio đa vai trò

Bắt đầu từ `main` tại `a6d549f`, với cây làm việc sạch. GitHub xác nhận CI GĐ5 trên commit này đã thành công. Nhánh Render GĐ5 có bộ khởi tạo riêng cho danh mục, tài khoản quản trị và hội viên. GĐ6 chỉ chạy local. [Lượt CI GĐ5](https://github.com/Phuoc1234565/Fitness-Club-PT-ERP/actions/runs/46636678432)

- `npm.cmd run db:portfolio` nạp hai cơ sở, năm vai trò, thẻ tháng, vé ngày cũ, gói PT, lớp Yoga đầy, số đo giả có phân công và hoa hồng tháng trước. Ngày lớp tính theo lần nạp. Dùng giao dịch và khóa seed, giữ nguyên mật khẩu, số buổi và giao dịch khi nạp lại.
- Trang đầu hội viên hiển thị gói, quyền vào cửa, buổi PT còn lại và lịch cá nhân kế tiếp. Quầy tra tên có hoặc không dấu. PT và quản lý thấy buổi đang chờ hội viên xác nhận.
- Playwright mở QR trên điện thoại, ghi nhận vé gym ở quầy và tải lại. Kịch bản PT kiểm tra số dư sau check-in, gửi lặp xác nhận buổi đã dạy và kiểm tra một khoản 150.000 ₫ ở cả PT và quản lý. Kịch bản hàng chờ dùng trực tiếp lớp đầy của GĐ6.
- Dùng Node 24.21.0, npm 11.19.0 và PostgreSQL 16 từ binary sẵn có. Khởi tạo cụm test riêng trên loopback, rồi nạp demo vào database mới. Các suite tạo DB tạm khác qua `TEST_ADMIN_URL`. Giữ schema GĐ5 và tám migration hiện có.
- Cập nhật hai action trong CI sang v6 để xử lý cảnh báo Node 20 của lượt GĐ5. Trình tự kiểm tra với PostgreSQL và Chromium giữ nguyên. Nhánh GĐ6 chỉ có commit local.

Đã thử cổng hội viên với dữ liệu portfolio ở 360 và 390 px, màn hình quản lý ở 1280 px. Ảnh trang hội viên trong README lấy từ phiên này. Hướng dẫn tái lập, kịch bản năm phút và checklist staging nằm trong [runbook Windows](portfolio-windows.md), [kịch bản demo](demo-script.md) và [hướng dẫn staging](deployment.md).

| Lệnh đã chạy từ thư mục gốc trên Windows | Kết quả GĐ6 |
| --- | --- |
| `npm.cmd run db:generate`, `npm.cmd run db:migrate`, `npm.cmd run db:portfolio` | Sinh client, áp tám migration và nạp được kịch bản trên DB demo trống. Kiểm thử nạp lại sau một buổi PT đã hoàn tất giữ số dư 9, sổ tiền công, lịch sử, lớp và mật khẩu. |
| `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build` | Cả ba qua. Rollup còn cảnh báo chú thích của Zod và chunk chính khoảng 598 kB trước gzip. |
| `npm.cmd test` | 3 unit và 24 kết quả integration trên 12 suite PostgreSQL, tính cả bài con. Bao gồm nhắc lịch nền khi Redis trống, giới hạn chi nhánh, InBody, export, thanh toán offline và nâng cấp từ GĐ4. |
| `npm.cmd run test:e2e` | 10/10 kịch bản Edge qua. Hai suite hàng chờ và bán vé được chạy lại riêng sau khi bổ sung kiểm tra giao diện. |
| `npm.cmd run dev` | Đăng nhập thành công trên bản portfolio ở cổng 5173 với Mai, Huy và quản lý. |

Trong lần chạy đầu, sandbox Windows chặn process con của Node và esbuild. Đã chạy lại với quyền mở process local. Lệnh seed gọi thẳng CLI bằng Node để làm việc trong đường dẫn Windows có ký tự `&`. Phép kiểm thời hạn hàng chờ từng phụ thuộc đồng hồ của tiến trình test. API hiện ghi cùng mốc cấp suất cho thời điểm cập nhật và hạn giữ; test đối chiếu đúng 600.000 ms giữa hai giá trị đã lưu, sau đó vẫn thử hết hạn và tranh suất.

Chưa chạy BullMQ và thử khởi động lại với Redis vì môi trường không có `TEST_REDIS_URL` riêng. Chưa thử webcam vật lý, CI của commit GĐ6, đăng nhập hay hành trình đa vai trò trên Render. Không phát sinh giao dịch thanh toán thật.

## GĐ7 · Ứng viên showcase online

Điểm đầu là `eb3f66b`, workspace sạch. Đã đối chiếu Blueprint, bootstrap, SPA và cấu hình origin của `origin/deploy/render-gd5` qua Git.

| Phạm vi | Tệp và hành vi |
| --- | --- |
| Trang khách | `public-home.tsx`, router và `showcase.tsx/.css`. Nút **Xem demo** dẫn tới năm bước với dữ liệu công khai, đường dẫn sâu, điều hướng bàn phím và nhãn mô phỏng. |
| Lời mời | `showcase-cli.ts` và script `showcase` trong `package.json`. Kiểm đích trước khi ghi, nạp nguyên tử trên DB trống, cấp mật khẩu riêng, tạo hợp đồng mẫu, lớp Yoga và buổi PT đã qua giờ. Thu hồi khóa tài khoản và phiên. Tái lập một đợt mới trên DB biệt lập khi ca cũ đã qua. |
| Hosting | `render.gd7.yaml`, `main.ts`, `config.ts`, `public-catalog.ts`. Một origin cho web build, API và Socket.IO, readiness đọc DB. Dùng lại schema GĐ6. Mẫu phát hành có tên tài nguyên riêng và tắt auto-deploy. |
| Nghiệm thu | `scripts/test-db.mjs`, `scripts/test-tls.mjs`, `playwright.config.ts`, `invites.test.ts`, `showcase.spec.ts` và helper camera dùng chung với GĐ6. Mỗi suite ghi trên DB tạm. |

README và [kịch bản demo](demo-script.md) mô tả hai lối trải nghiệm. [Runbook phát hành](release-gd7.md) có thứ tự phê duyệt, biến cấu hình, sao lưu, phục hồi thử, smoke test và quay lui. Ngày 02/12/2026, Render trong My Workspace ghi DB Free GĐ5 hết hạn 18:40:40 ngày 31/12/2026 theo giờ Việt Nam. Kiểm tra lại trước khi duyệt tài nguyên.

### Nghiệm thu cục bộ GĐ7

- Đã chạy lại trên Windows với cụm PostgreSQL 16 tạm độc lập. Sinh Prisma Client, lint, typecheck, build và kiểm tra khoảng trắng trong diff đều qua.
- Qua 3 unit, 25 kết quả integration và 14/14 Playwright trên Edge, gồm 10 ca hồi quy và 4 ca GĐ7. Trang khách qua 360, 390 và 1280 px, giữ bước khi tải lại, không gọi API từ kịch bản. Luồng mời qua HTTPS loopback dùng cookie Secure/HttpOnly, QR và WebSocket; số dư PT vẫn 10 sau check-in, còn 9 sau xác nhận, chỉ ghi một khoản 150.000 ₫ dù xác nhận lại. Webcam vật lý chưa thử.
- Blueprint dùng thuộc tính PostgreSQL database theo tài liệu Render. Startup đối chiếu tên DB, còn lệnh cấp và thu hồi cần SHOWCASE_TARGET xác nhận riêng. Test kiểm sai đích và chặn dùng cấu hình startup để cấp hoặc thu hồi.
- Schema không đổi. Chưa áp Blueprint, chưa provision hoặc deploy trên Render. Kiểm tra GitHub Actions theo đúng SHA của nhánh ứng viên trước khi duyệt phát hành.

## GĐ8 · Demo portfolio độc lập

Xuất phát từ cây sạch ở `b303c33` trên `feat/gd7-online-showcase`. Đã đọc prompt tổng quan, prompt GĐ8, README và các tài liệu nghiệp vụ, dữ liệu, demo, triển khai, Windows và phát hành GĐ7. Workspace thiếu prompt GĐ7 riêng và `AGENTS.md`. Bảng đối chiếu với mã/test GĐ7, lệnh Windows, ảnh chụp và quy trình quay lui nằm trong [bàn giao GĐ8](release-gd8.md).

Entry Vite tĩnh dùng dữ liệu và khung hiển thị chung với `/demo/*`. Khách mở từng bước qua hash, xem số dư sau check-in, xác nhận PT, đối chiếu tiền công rồi thử hàng chờ Yoga. Màn check-in đặt số dư 10/10 vào phần nổi bật và giữ giờ vào cửa ở dòng chi tiết. CI có job riêng cho bản tĩnh. Bản phát hành mời tiếp tục theo [GĐ7](release-gd7.md).

| Kiểm tra tại máy | Kết quả |
| --- | --- |
| Build tĩnh từ nguồn sạch | `npm.cmd ci --offline --ignore-scripts --workspace @club/web` và `npm.cmd run build:showcase` qua với Node 24.21.0, npm 11.19.0. Không có .env, Prisma Client hoặc dependency backend cần cho build. Cả bốn tệp đầu ra trùng từng byte với bản build ở workspace. |
| `npm.cmd run test:showcase` | 4/4 trên Edge. Đủ năm bước, nhánh Yoga, 360/390/1280 px, keyboard, deep link dưới thư mục con, reload, lịch sử, bước sai, reduced motion. Bộ giám sát ghi nhận 0 request ngoài danh sách asset/trang, 0 WebSocket, 0 lần đọc/ghi cookie qua JavaScript và 0 lỗi console/page. |
| Rà output | Một HTML, một JS, một CSS và favicon. Đã rà source map, URL backend, tài khoản mời và giá trị cấu hình riêng. Đã chụp desktop và mobile từ bản preview. |
| `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build` | Đều qua. Rollup cảnh báo chú thích của Zod và kích thước chunk dashboard khi build full-stack. |
| `npm.cmd test` | 3 unit và 25 kết quả integration qua trên PostgreSQL 16 biệt lập, gồm bài GĐ7 cấp và thu hồi lời mời. |
| `npm.cmd run test:e2e` full-stack | 13/14 qua. Ba viewport của `/demo` đều đạt. Ở bài lời mời, mở `/hop-dong` rồi reload ngay trả về đăng nhập. Lỗi lặp lại khi chạy riêng `npm.cmd run test:e2e -- showcase.spec.ts` và trên bản sao GĐ8 sạch. |
| Đối chứng lời mời | Bản sao nguyên commit GĐ7 `b303c33` qua 4/4 trong lần đối chứng. Một bài chẩn đoán riêng trên GĐ8 đợi thấy số dư 10/10 **trước** khi reload, sau đó giữ mọi phép kiểm gốc và qua toàn bộ luồng QR, xác nhận, 9/10 và tiền công. Repo giữ nguyên bài kiểm GĐ7. Nguyên nhân của khác biệt khi reload tức thì chưa được xác định. |
| Git | `git diff --check` và kiểm diff staged qua. Thay đổi nằm trên `feat/gd8-static-showcase`. Nhánh phát triển có thể chia sẻ để review. Nghiệm thu phát hành còn chờ xử lý ca reload lời mời. |

Đã build và test tại máy. Preview tĩnh chạy ở [localhost:4178](http://127.0.0.1:4178/). Chưa phát hành.

## GĐ9 · Nghiệm thu phiên và demo tĩnh

Ngày 03/12/2026, checkout ban đầu sạch, `main`, `origin/main` và nhánh GĐ8 cùng ở `eda6109fbe56e6ef47db207dbccfcbfe567d75a4`, sau GĐ7 `b303c33`. Nhánh làm việc là `feat/gd9-release-readiness`. Đã đối chiếu prompt GĐ9, super prompt tổng quan, README, progress, domain-rules, data-model, demo-script, deployment, portfolio-windows và hai bàn giao GĐ7/GĐ8. Không tìm thấy AGENTS.md trong repo hoặc prompt GĐ8 riêng trong repo và hai thư mục tải xuống đã kiểm.

### Đối chứng trên GĐ8

Windows, Node 24.21.0, npm 11.19.0, PostgreSQL 16 riêng trên loopback, Edge 158.0.4370.45 và Chrome 158.0.8127.89 headless. Mỗi lượt nguyên trạng dùng DB mới, chứng chỉ HTTPS tạm, bốn context đăng nhập riêng và retries bằng 0.

| Môi trường | Lệnh hoặc phép kiểm | Kết quả | SHA nguồn |
| --- | --- | --- | --- |
| GitHub Actions, Ubuntu | `showcase`, `verify` | Run lịch sử thành công. [GitHub Actions #6](https://github.com/Phuoc1234565/Fitness-Club-PT-ERP/actions/runs/47062524637) | `eda6109` |
| Windows Edge | `npm.cmd run test:e2e -- showcase.spec.ts` × 5 | 5/5 lượt qua cả bốn ca. Hội viên vào thẳng hợp đồng, reload ngay, xem đủ 10/10, quét QR và xác nhận PT. | `eda6109` |
| Windows Chrome | Cùng lệnh và fixture × 5 | 15/15 ca khách qua. Cả 5 ca bốn người dừng khi chờ tiêu đề Tổng quan sau đăng nhập, trước bước reload. | `eda6109` |
| Windows Chrome, chẩn đoán | Chỉ đăng nhập hội viên, giữ nguyên `goto('/hop-dong'); reload()`, lặp 5 context mới | 5/5 thấy 10/10. Lượt này chỉ đo phần hội viên. | bản sao `eda6109` có quan sát |
| Windows Edge, chẩn đoán | Ép riêng phản hồi refresh thành 503 | GĐ8 hiển thị form đăng nhập và thiếu nút thử lại. Trong cùng suite, ca ba lần reload và hết hạn phiên qua. | bản sao `eda6109` có quan sát |

Trong một lượt Edge thành công, tính từ login 201, `/me` trả 200 ở +14 ms và `/hop-dong` trả 200 ở +710 ms. Request refresh bắt đầu ở +840 ms rồi bị hủy ở +841 ms. Trang mới gửi refresh ở +872 ms, nhận 201 ở +889 ms và `/me` trả 200 ở +896 ms. Cookie đến endpoint đúng phạm vi qua HTTPS với Secure, HttpOnly và SameSite Strict.

### Thay đổi GĐ9

**Tái hiện.** Với ba lần reload liên tiếp và request refresh còn phụ thuộc vào document, 3/5 lượt Edge và 5/5 lượt Chrome mất phiên trước khi đến bước cố ý làm hết hạn. Trên bản sao có quan sát server, Edge tái hiện 3/5 lượt. Cả ba đều ghi nhận refresh token đã dùng. Trong một lượt, sau request bị hủy ở 2.170 ms, server nhận lại credential đã rotation khoảng 57 ms sau lần thấy credential còn hiệu lực. Trình duyệt nhận 401 ở 2.273 ms. Khóa trong giao dịch và quy tắc dùng lại khiến server thu hồi cả họ phiên. Đây là nguyên nhân đã quan sát của ca reload liên tiếp. Biên bản cũ về một lần reload thiếu log server để xác định cùng nguyên nhân.

**Sửa luồng refresh.** Trang có đăng nhập dùng SharedWorker cùng origin để thực hiện request refresh đang dở qua lần thay document. Các trang dùng chung promise đang chạy. Worker chỉ giữ kết quả trong bộ nhớ đến khi gửi lại cho trang. Lượt sau vẫn xác minh với API và `/me`. Trình duyệt thiếu SharedWorker dùng fetch với `keepalive`. Bản tĩnh và route khách tiếp tục dùng entry riêng. [Vòng đời SharedWorker](https://html.spec.whatwg.org/multipage/workers.html)

**Xử lý lỗi.** Frontend GĐ8 coi mọi phản hồi refresh ngoài 2xx là mất phiên. GĐ9 dùng 401 để nhận biết phiên bị từ chối. Trong lúc xác minh, trang bảo vệ hiển thị trạng thái đang khôi phục. Khi mất kết nối hoặc gặp 503, người dùng ở lại đường dẫn để thử lại. Quy trình rotation, kiểm origin, kiểm quyền, schema và dữ liệu nghiệp vụ tiếp tục dùng mã GĐ8.

Đã thêm kiểm thử lặp, lỗi kết nối, hết hạn phiên và mốc thời gian tùy chọn theo danh sách endpoint cố định. Bản tĩnh dùng entry, dữ liệu mẫu và chuyển động GĐ8. Đã kiểm màu từ stylesheet: chữ chính/nền 12,18:1, nhãn “Demo portfolio”/nền 6,05:1, nhãn chi tiết/nền trắng 6,60:1, chữ/nút lime 10,94:1, viền focus/trạng thái bước đang chọn 3,50:1.

### Ma trận nghiệm thu GĐ9

Các dòng sau dùng cây mã nguồn ứng viên `f6ee43ef807a50fd48db9dc88a1152eb4a20499b` và môi trường Windows mô tả ở trên. Mỗi suite nghiệp vụ có DB và chứng chỉ riêng khi chạy HTTPS. Mỗi ca lặp dùng một context trình duyệt mới. Ca kiểm lỗi 503 tại refresh dùng nhánh fetch trực tiếp, ca 503 tại `/me` và ca reload lặp dùng SharedWorker.

| Môi trường | Lệnh | Kết quả |
| --- | --- | --- |
| Windows | `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build` | Cả ba qua. Build full-stack có cảnh báo Rollup về chú thích của Zod và chunk trên 500 kB. |
| Windows, PostgreSQL 16 | `npm.cmd test` | 3/3 unit và 25/25 kết quả integration. Có kiểm sai cơ sở của quầy, PT, hội viên, Yoga và thu hồi lời mời. |
| Windows Edge và Chrome, headless | `npm.cmd run test:e2e -- session-restore.spec.ts --repeat-each=5` | Edge 15/15, Chrome 15/15. Mỗi browser có 5 lượt tải lại ba lần liên tiếp, giữ đúng hợp đồng và 10/10, sau đó từ chối phiên hết hạn. Hai ca 503 đều khôi phục đúng hợp đồng khi bấm Thử lại. |
| Windows Chrome, headless | `npm.cmd run test:e2e -- showcase.spec.ts` | 4/4. Ba viewport khách, cookie đúng thuộc tính và path, QR, 10/10 sau check-in, 9/10 sau xác nhận, một khoản 150.000 ₫, đăng xuất. |
| Windows Edge, headless | `npm.cmd run test:e2e` | **17/17** trong một lượt đầy đủ, exit 0. Hai lượt trước trên cùng cây mã dừng sớm ở hai ca khác nhau: 4 qua rồi timeout camera giả ở `demo.spec.ts`, và 3 qua rồi timeout khi chờ tên hội viên mới ở `day-pass-counter.spec.ts`. Hai ca đều qua ở lượt cuối với fixture mới và cùng timeout, retries 0. Chưa xác định nguyên nhân hai timeout. |
| Windows Edge, static preview | `npm.cmd run test:showcase` và `scripts/package-showcase.ps1 -Revision f6ee43e -Offline` | 8/8 ở workspace và 8/8 ở Git tree sạch. Root và thư mục con qua kiểm hash trực tiếp, reload, lịch sử, keyboard, kích thước, reduced motion, request và console. |

Ứng viên tĩnh có 4 tệp. SHA-256 từng tệp khớp giữa gói ZIP đã giải nén và preview thực trên cổng 4178. SHA-256 của ZIP bàn giao `Nhip-Club-GD9-f6ee43e.zip` là `039bf1d6e17a5b47921a3cd29e71050c90b45ee57fa2037eb4dd13bf14e0248f`. Phần tĩnh sẵn sàng cho Phước duyệt. Bản đăng nhập đạt phạm vi nghiệm thu Windows nêu trên. Linux GĐ9 chưa chạy tại máy (WSL chỉ có docker-desktop). Chưa kiểm tải lại liên tiếp trên browser thiếu SharedWorker. Webcam vật lý và smoke trên host public chờ bước duyệt riêng.

Xem [cách build, kiểm thử, đóng gói và duyệt GĐ9](release-gd9.md), [biên bản GĐ8](release-gd8.md) và [bước xác nhận trên preview local](http://127.0.0.1:4178/#/xac-nhan).

## GĐ10 · Bảo mật và phục hồi

Trên nền GĐ9 `24bd637`, đã kiểm quyền phía Nest, bổ sung audit bảo mật và kiểm Gitleaks, chạy cảnh báo Prometheus và dashboard Grafana trên loopback. Bài thu hồi lời mời dùng CLI hiện có. Bài phục hồi PostgreSQL riêng xác nhận QR giữ 10/10, xác nhận buổi hai lần còn 9/10 và chỉ có một khoản công 150.000 ₫. Lượt gần nhất mất **7,098 giây** từ khi bắt đầu khôi phục tới khi nghiệp vụ đạt.

[Bằng chứng, số test, ảnh Grafana và thẻ portfolio nháp](security/gd10-evidence.md) · [Hồ sơ quyền và trách nhiệm](security/nist-profile.md) · [Runbook ứng phó](security/incident-runbook.md) · [Runbook phục hồi](security/backup-restore.md)
