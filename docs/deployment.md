# Chạy bản staging Nhịp Club

## Checklist GĐ6 trước một buổi showcase

- [ ] Dùng môi trường và database staging riêng, HTTPS đúng origin, không gian thử chỉ chứa dữ liệu giả. Cấp riêng tài khoản theo vai trò và cơ sở, phân phối thông tin đăng nhập qua kênh riêng và thu hồi sau buổi thử. Giữ `DEMO_MODE=false`, bỏ các biến test, mật khẩu seed và khóa offline.
- [ ] Kiểm tra trang công khai và catalog, đăng nhập bằng tài khoản được cấp, reload đường dẫn sâu như `/hop-dong` và kiểm tra cookie Secure. Thử từng vai trò đã provision. Trên nhánh Render GĐ5, bootstrap chỉ cấp quản trị và hội viên cùng bảng giá.
- [ ] Mở hai quầy cùng cơ sở và một quầy khác cơ sở. Kiểm tra WebSocket upgrade, sự kiện check-in ở đúng cơ sở và thông báo chỉ đến hội viên liên quan. Kiểm tra trình duyệt đồng bộ lại từ API sau sự kiện.
- [ ] Trong giờ API hoạt động, đặt một lịch thử sắp bắt đầu trong 60 phút. Kiểm tra thông báo qua hai chu kỳ nhắc và sau khi khởi động lại. Kiểm tra số lượng thông báo cho cùng người, buổi và giờ bắt đầu.
- [ ] Ghi commit ứng dụng và phiên bản schema. Tạo bản dump trước nâng cấp, phục hồi thử vào DB biệt lập và đối chiếu tổng giao dịch. Chuẩn bị release quay lui và kiểm tra lại đăng nhập, QR, báo cáo sau khi chuyển phiên bản.
- [ ] Kiểm tra ngày hết hạn DB trong dashboard trước buổi demo. Render Postgres Free có hạn 30 ngày kể từ khi tạo, thêm 14 ngày gia hạn sau khi hết hạn trước khi dữ liệu bị xóa. Free thiếu backup do nền tảng quản lý. Xuất bản sao trước khi DB ngừng truy cập và lên lịch phục hồi thử. [Giới hạn chính thức của Render](https://render.com/docs/free#free-postgres)

Checklist này dành cho lần nghiệm thu staging riêng. GĐ6 được kiểm tra trên Windows local. Webcam vật lý, phiên đăng nhập HTTPS và nghiệp vụ trên Render cần được kiểm tra tại môi trường tương ứng.

### Kiểm chứng BullMQ khi có Redis test

Đặt `TEST_REDIS_URL` trỏ Redis dành riêng cho test, đồng thời kiểm tra `TEST_ADMIN_URL`. Chạy `npm.cmd run test:integration -- finance-notifications.test.ts` để thử vòng nhắc và chống lặp. Một lượt suite xanh cũng có thể do PostgreSQL dự phòng. Để xác minh BullMQ, đặt `REDIS_URL` của demo local trỏ vào Redis test riêng đó, chạy `npm.cmd run dev`, tạo lịch trong cửa sổ 60 phút và kiểm tra job hoàn tất trong queue `nhip-club-appointment-reminders`. Đối chiếu đúng một thông báo trong hộp tin, dừng ứng dụng bằng Ctrl+C rồi chạy lại cùng cấu hình. Sau ít nhất 60 giây, kiểm tra số job đã hoàn tất tăng, lịch tạo job định kỳ còn một và cùng thông báo không bị tạo lần hai. Lưu kết quả theo từng lần chạy. Khi để trống Redis, PostgreSQL tự quét mỗi 30 giây.

### Điều kiện mở mốc thanh toán sandbox

Chọn nhà cung cấp và cấp tài khoản sandbox cùng tài liệu xác thực. Chuẩn bị callback HTTPS, bí mật tách theo môi trường, quy trình luân chuyển và giới hạn log. Chốt cách đối chiếu giao dịch, phí, hoàn tiền và xử lý chênh lệch. Nghiệm thu trên tiền thử với các ca thành công, thất bại, hết hạn, sai chữ ký/số tiền/đơn hàng, callback lặp hoặc đến muộn, phục hồi sau gián đoạn và đối soát khớp hai bên. GĐ6 chỉ dùng mô phỏng trên dev/test.

## Chuẩn bị

Dùng Node 24.x, npm 11.x, PostgreSQL 16 và reverse proxy HTTPS có thể phục vụ file tĩnh. Chạy một instance API. Dành database, tài khoản PostgreSQL và thư mục release riêng cho staging. Tài khoản migration cần quyền tạo bảng, kiểu và index. Tài khoản runtime cần đọc/ghi các bảng nghiệp vụ. Người vận hành cấp tài khoản ứng dụng staging qua quy trình nội bộ. Repo chỉ cung cấp seed tài khoản demo cho dev/test.

Đặt biến qua trình quản lý tiến trình hoặc file cấu hình riêng của môi trường. Giữ thông tin kết nối ngoài Git và ngoài thư mục web tĩnh.

| Biến | Giá trị cho staging |
| --- | --- |
| NODE_ENV | `staging` (bản chính thức dùng `production`) |
| DEMO_MODE | `false` |
| DATABASE_URL | URL PostgreSQL của database staging |
| WEB_ORIGIN | Origin HTTPS chính xác, ví dụ `https://staging.example.invalid`, không kèm đường dẫn hoặc dấu / cuối |
| PORT | Cổng loopback API, mặc định 3100 |
| REDIS_URL | Để trống để dùng bộ nhắc PostgreSQL. Nếu bật BullMQ, dùng Redis riêng cho môi trường. |
| OFFLINE_SIGNING_KEY, DEMO_PASSWORD, TEST_ADMIN_URL, TEST_REDIS_URL | Để trống trên staging |

Cả staging và production từ chối khởi động nếu bật demo, đặt khóa ký offline hoặc cấu hình web thiếu HTTPS. Seed kiểm tra môi trường trước khi kết nối database. Tác vụ thử nghiệm chỉ chạy từ checkout test với TEST_ADMIN_URL riêng.

## Build và nâng cấp tại chỗ

Chuẩn bị release ở thư mục mới trên cùng máy. Ghi lại mã commit đang phục vụ, vị trí bản web/API và bản sao lưu database có thể khôi phục. Từ gốc release, với cấu hình staging đã nạp:

```powershell
npm.cmd ci
npm.cmd run db:generate
npm.cmd run build
npm.cmd run db:migrate
node apps/api/dist/src/main.js
```

`db:migrate` chạy Prisma migrate deploy, chỉ áp các migration còn thiếu. Trên database GĐ4 tại `72144bb`, migration mới là `202612020007_offline_payment_requests`. Nó thêm kiểu trạng thái, bảng yêu cầu và sự kiện, các khóa ngoại và index riêng. Dữ liệu thu, hoàn và đối soát hiện có giữ nguyên. Không có migration GĐ5 bắt buộc đổi đồng thời phiên bản API và database. Nếu migrate lỗi, kiểm tra trạng thái bằng `npx.cmd prisma migrate status` và xử lý nguyên nhân trước khi chuyển traffic.

Phục vụ `apps/web/dist` từ reverse proxy cùng origin. Đường dẫn React (ví dụ `/hop-dong`) cần fallback về `index.html`. Chuyển nguyên đường dẫn `/api/` tới `http://127.0.0.1:3100` và bật HTTP/1.1 WebSocket Upgrade cho `/api/socket.io`. Giữ header Origin của trình duyệt. Cấu hình proxy bắt đầu ở metadata phương thức, đường dẫn và mã phản hồi. Loại cookie, Authorization, chữ ký, nội dung request/response và dữ liệu hồ sơ khỏi log.

## Xác nhận release

1. Mở trang chủ và tải lại một đường dẫn sâu. Trong trình duyệt, GET `/api/v1/public/catalog` trả 200 và JSON từ PostgreSQL. GET `/api/v1/me` khi chưa đăng nhập trả 401.
2. Đăng nhập bằng tài khoản staging được cấp. Tải lại trang để kiểm tra cookie Secure và origin. Lễ tân vào Hợp đồng để kiểm tra danh sách. Các nút thu mô phỏng và tạo yêu cầu giả lập chỉ xuất hiện trong demo.
3. Mở quầy hoặc hộp thông báo. Trong DevTools → Network → WS, kiểm tra kết nối `/api/socket.io` có phản hồi 101 và Socket.IO hoàn tất xác thực. Dùng hai phiên quầy thuộc cùng cơ sở để quan sát cập nhật sau lượt check-in bằng dữ liệu thử.
4. Với REDIS_URL trống, API kiểm tra lịch nhắc bằng PostgreSQL mỗi 30 giây. Dùng lịch thử sắp đến trong 60 phút, kiểm tra hộp thông báo và tải lại. Khi chạy test BullMQ, đặt TEST_REDIS_URL trỏ Redis dành riêng cho test rồi chạy lại bộ finance-notifications.

## Quay về bản ứng dụng trước

Dừng API mới, chuyển thư mục tĩnh và lệnh chạy API về cùng release trước, giữ cấu hình staging an toàn và khởi động lại. Thử lại trang chủ, đăng nhập, API và WebSocket. GĐ4 đọc được các bảng cũ với schema sau migration GĐ5. Giao diện tra cứu yêu cầu và xử lý thông báo offline cần API GĐ5. Giữ bảng mới để tiếp tục tra cứu khi nâng lại. Khôi phục database từ backup là thao tác phục hồi riêng có thể làm mất các giao dịch mới hơn.
