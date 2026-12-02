# Nhịp Club GĐ7 · Runbook ứng viên phát hành

Nhánh `feat/gd7-online-showcase` tiếp nối `eb3f66b`. Ứng viên giữ schema GĐ6 gồm tám migration. Từ nhánh `deploy/render-gd5`, GĐ7 kế thừa cách phục vụ SPA và Nest cùng origin, dùng cổng Render và suy ra origin HTTPS từ môi trường. Công cụ cấp tài khoản chạy riêng theo yêu cầu của người vận hành. Tài khoản quản trị toàn chuỗi nằm ngoài bộ lời mời.

## Kiểm tra từ checkout

Dùng Node 24, npm 11 và PostgreSQL test cho phép tạo DB tạm. Với checkout mới, chạy `npm.cmd ci`. Đặt `TEST_ADMIN_URL` bằng trình quản lý bí mật hoặc cấu hình local riêng. Đối chiếu host, cổng và tên DB bảo trì với cụm test đã chọn. Trên Windows, Edge và OpenSSL đi kèm Git for Windows có thể dùng cho Playwright. Trên Linux, dùng Chromium của Playwright và OpenSSL.

```powershell
node -r dotenv/config -e "const u=new URL(process.env.TEST_ADMIN_URL); console.log(u.hostname,u.port||5432,u.pathname)"
npm.cmd run db:generate
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
npm.cmd test
npm.cmd run test:e2e
git diff --check
```

Bộ test tạo, kiểm tên, migrate và dọn một DB mới cho mỗi suite. Chạy riêng GĐ7 bằng `npm.cmd run test:integration -- invites.test.ts` và `npm.cmd run test:e2e -- showcase.spec.ts`. Suite trình duyệt build Vite, chạy Nest ở staging, phát chứng chỉ test ngắn hạn cho loopback và chuyển TLS tới Nest như một reverse proxy. Có thể mở trang khách qua `npm.cmd run dev` tại [localhost](http://127.0.0.1:5173/demo) nếu đã chuẩn bị môi trường local theo README.

## Dựng cơ sở trải nghiệm cho người được mời

1. Tạo **database mới trống** trên PostgreSQL thử nghiệm, đặt tên dạng `nhip_gd7_<đợt>`. Dùng thông tin kết nối riêng. Bảo quản lịch sử của các đợt trước.
2. Chuẩn bị bản build bên trên. Chạy công cụ vận hành trong một tiến trình có quyền migration/provision và kết nối được tới DB. Trên Render dùng môi trường vận hành đã được duyệt, cùng workspace và region, có quyền mạng nội bộ tới DB. Free web service thiếu SSH và one-off job. Nếu chưa có nơi chạy công cụ hoặc workspace đã dùng suất DB Free, giữ bản ứng viên local tới khi có phương án tài nguyên được duyệt. [Mạng riêng Render](https://render.com/docs/private-network) · [Giới hạn Free](https://render.com/docs/free)
3. Đặt `NODE_ENV` cho staging, tắt `DEMO_MODE`, đặt `DATABASE_URL` và origin HTTPS được duyệt qua `WEB_ORIGIN`. Trên test loopback có thể dùng môi trường test với demo tắt. Ở tiến trình vận hành, đặt **`SHOWCASE_TARGET`** theo host, cổng và tên DB lấy độc lập từ thông tin đích đã duyệt, dạng `host:port/tên_db`. Loại biến và bí mật demo/test của GĐ6 khỏi môi trường staging.
4. Chạy lần lượt các lệnh dưới, dừng nếu một bước báo lỗi. `check` đối chiếu cấu hình và `current_database()` trước migration. Trước `provision`, cấp năm mật khẩu ngẫu nhiên, khác nhau, từ 16 ký tự đến 72 byte qua kho bí mật. Tên biến là `INVITE_MEMBER_PASSWORD`, `INVITE_GUEST_PASSWORD`, `INVITE_DESK_PASSWORD`, `INVITE_TRAINER_PASSWORD`, `INVITE_MANAGER_PASSWORD`.

```powershell
npm.cmd run showcase -- check
if ($LASTEXITCODE) { throw 'Dừng tại kiểm tra đích' }
npm.cmd run db:migrate
if ($LASTEXITCODE) { throw 'Migration thất bại' }
npm.cmd run showcase -- provision
```

5. Bàn giao từng tài khoản qua kênh riêng theo vai trò trong [kịch bản](demo-script.md). Mỗi tài khoản chỉ dành cho một người trong một đợt. Bộ cấp tạo một cơ sở, hai hội viên, một quầy, một PT và một quản lý. Gói tháng và gói PT đã hoạt động, buổi PT hôm qua đủ điều kiện đánh dấu đã dạy, lớp Yoga ngày mai có sẵn người giữ chỗ. Công cụ ghi nguồn hợp đồng mẫu vào audit. Sổ thanh toán bắt đầu trống.
6. Chạy lại `provision` trả trạng thái của bộ đã cấp. Mật khẩu, quyền đã thu hồi, số buổi, tiền công và lịch sử vẫn giữ nguyên. Khi lớp cũ qua ngày, bị hủy hoặc lượt PT đã dùng, provision **đợt mới trên DB trống biệt lập**. Cách này tránh giành chỗ của hội viên đã đặt, sửa số dư hoặc tự khôi phục quyền cũ. Sau khi kiểm tra đợt mới, người vận hành mới duyệt đổi đích của bản thử.
7. Khi hết lời mời, chạy `npm.cmd run showcase -- revoke guest`; thay `guest` bằng đúng bí danh cần thu hồi. Lệnh vô hiệu hóa tài khoản và các phiên trong cùng giao dịch. Kiểm lại đăng nhập và tải lại từ phiên cũ. Gỡ biến mật khẩu khỏi tiến trình vận hành sau bàn giao. API chạy độc lập với các mật khẩu cấp ban đầu.

## Bản build Render và thứ tự phê duyệt

Ngày 02/12/2026, Render ghi nhận database `nhip_club_demo` trên instance GĐ5 `nhip-club-gd5-demo-wxxq` của **My Workspace** ở trạng thái available. Gói Free hết hạn **31/12/2026 lúc 18:40:40 (giờ Việt Nam)**. Workspace này đã có DB Free. Cần duyệt một đích biệt lập khả dụng cho GĐ7 trước khi áp Blueprint.

Mẫu [render.gd7.yaml](../render.gd7.yaml) dùng tên dịch vụ và DB mới, manual deploy và IP allow list rỗng cho kết nối DB bên ngoài. Build cài theo lockfile, generate Prisma Client, build web/API. Start kiểm tra đích, chạy migration và mở Nest. Endpoint readiness đọc schema nghiệp vụ, trả `200` hoặc `503`.

| Phạm vi | Biến |
| --- | --- |
| Web/API | `NODE_ENV`, `NODE_VERSION`, `DEMO_MODE`, `SERVE_WEB`, `PORT`, `DATABASE_URL`, `SHOWCASE_DB_NAME` |
| Origin | `WEB_ORIGIN` khi dùng domain đã duyệt, hoặc `RENDER` và `RENDER_EXTERNAL_URL` do nền tảng cấp |
| Nhắc lịch | PostgreSQL mặc định. `REDIS_URL` chỉ dành cho Redis riêng đã được duyệt. |
| Chỉ trong terminal vận hành | `SHOWCASE_TARGET` và năm biến `INVITE_*_PASSWORD` ở trên |

1. **Duyệt nhánh và tài nguyên.** Xem diff với GĐ6 và xác nhận tên tài nguyên mới, region, giới hạn tài khoản và quyền vận hành. Trong Dashboard mở đúng DB Free, ghi ngày tạo, ngày hết hạn, trạng thái và người chịu trách nhiệm lưu dữ liệu. Kiểm lại khi tới ngày rollout. Render quy định DB Free hết hạn sau 30 ngày, có 14 ngày gia hạn trước khi bị xóa và không có backup được quản lý. [Render Free](https://render.com/docs/free#free-postgres)
2. **Lưu điểm quay lui.** Ghi commit và deploy tốt gần nhất. Dùng `pg_dump -Fc` từ nguồn được duyệt, lưu bản sao ngoài Git và đĩa tạm của web service. Phục hồi thử với `pg_restore --exit-on-error --no-owner` vào DB trống biệt lập, kiểm số hợp đồng, ledger, công PT, trạng thái lời mời và các migration. Chọn thời điểm ngừng ghi nếu cần quay lại DB cũ.
3. **Push khi được duyệt**, kiểm tra GitHub Actions của đúng SHA. Sau khi CI xanh và chủ dự án duyệt deploy thử, xem preview Blueprint từ đường dẫn riêng ở trên, kiểm tra tất cả thay đổi dự kiến rồi mới áp dụng lên tài nguyên thử. Bản thử cần origin HTTPS cùng site cho HTML, `/api/v1` và `/api/socket.io`.
4. **Smoke test HTTPS.** Mở `/`, bấm **Xem demo**, tải lại `/demo/da-day` trong cửa sổ khách. Kiểm nhãn dữ liệu mẫu và Network. Mở `/dang-nhap`, kiểm `/api/v1/public/catalog`, `/api/v1/public/catalog/ready`, JSON 404 ở API sai và 401 tại `/api/v1/me` khi chưa đăng nhập. Thử đăng nhập, cookie Secure/HttpOnly, reload đường dẫn sâu và đăng xuất.
5. Quét QR trong phiên quầy đúng cơ sở, kiểm tên và 10/10, thử webcam vật lý trên HTTPS. PT đánh dấu đã dạy, hội viên xác nhận, quản lý kiểm 9/10 và một khoản công. Thử hàng chờ, giới hạn truy cập chéo vai trò và Socket.IO qua WebSocket đúng origin. Hai quầy cùng cơ sở nhận tín hiệu làm mới. Hội viên chỉ thấy hộp tin của mình. Dùng lịch thử trong 60 phút để kiểm nhắc lịch và chống lặp.
6. Xem readiness và log theo thời điểm, request ID, route và status. Không ghi Authorization, cookie, mật khẩu, token QR, URL DB, payload hồ sơ hoặc chữ ký. Chỉ sau smoke test đạt mới đề nghị thay link portfolio, với phê duyệt riêng.

Nếu bản thử lỗi, dừng chuyển traffic, giữ đường dẫn công khai trước đó. Rollback dịch vụ về artifact tốt còn trong lịch sử deploy, đối chiếu lại biến môi trường, startup và health check. Rollback ứng dụng không phục hồi DB. Với dữ liệu mẫu có thể cấp một đợt mới trên DB riêng; nếu cần giữ lịch sử thì dùng bản phục hồi đã thử, kiểm dữ liệu và duyệt chuyển kết nối. [Render Rollbacks](https://render.com/docs/rollbacks)
