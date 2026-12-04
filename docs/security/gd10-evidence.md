# Nghiệm thu GĐ10 · Nhịp Club

Ngày 05/12/2026, giờ Việt Nam. Cây làm việc xuất phát từ bản bàn giao GĐ9 `24bd63780b75e911ce6b35c2ca6e18a67728e852` trên `feat/gd9-release-readiness`. Gói tĩnh GĐ9 trong biên bản trước được tạo từ `f6ee43ef807a50fd48db9dc88a1152eb4a20499b`. Ref `main` và `origin/main` trong checkout vẫn ở `eda6109`. Đây là nghiệm thu local trên thay đổi chưa commit. [Bàn giao GĐ9](../release-gd9.md)

**Môi trường.** Windows, Node 24.21.0, npm 11.19.0, Prisma 7.10.1, PostgreSQL server 16.16 trên loopback, client dump/restore 16.10. Playwright 1.65.1 dùng Edge headless 158.0.4370.45. Tài khoản, giao dịch và lịch đều là fixture. Các suite dùng DB mới của cụm test GĐ10. TLS của luồng lời mời dùng chứng chỉ loopback do harness tạo.

### Kiểm thử và kết quả

| Lệnh hoặc phép kiểm | Kết quả local |
| --- | --- |
| `npm.cmd run db:generate`, `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build` | Qua. Vite vẫn cảnh báo chunk full-stack trên 500 kB. |
| `git diff --check` | Qua. Git trên Windows báo sẽ chuẩn hóa LF/CRLF ở một số tệp. |
| `npm.cmd test` | 3/3 unit, 26/26 kết quả integration trong 13 suite file. Có ca đọc InBody sau khi gỡ vai trò, gỡ phân công PT, đổi quyền nhân viên trong phiên đang mở và thu hồi một lời mời. |
| `npm.cmd run test:e2e` | 17/17 trên Edge trong một lượt đầy đủ. Luồng lời mời HTTPS kiểm cookie Secure/HttpOnly, đăng xuất, tải lại ba lần, hết hạn và phục hồi sau 503. |
| `npm.cmd run build:showcase`, `npm.cmd run test:showcase` | 8/8 trên Edge. Preview tại root và thư mục con chỉ phục vụ tệp tĩnh. |
| Gitleaks 8.24.3 · `gitleaks git --log-opts=--all --redact=100 --no-banner .` | Quét 12 commit trong các ref local, exit 0. Quét thêm bản sao các tệp Git theo dõi và tệp mới ngoài ignore bằng `gitleaks dir`. Một chuỗi giả tạo trong bộ nhớ qua `gitleaks stdin` cho exit 1 như kỳ vọng. |
| `promtool check config prometheus.yml`, `promtool test rules alerts.test.yml` trong `monitoring` | Prometheus 3.5.0 nạp được một rule. Ba kỳ vọng đều đạt gồm 4 lỗi không báo, 7 lỗi báo, trở về 1 thì hết báo. |
| Prometheus + Grafana trên loopback | Trên một DB fixture phục hồi, bộ sự kiện tổng hợp cho gauge 0 → 3 → 7. Ở 3, danh sách alert rỗng. Ở 7, Prometheus báo `firing`. Grafana OSS 12.1.1 truy vấn lại qua datasource được 7 và vẽ panel. |
| `npm.cmd run test:recovery` | Ba lượt độc lập đều qua checksum, kiểm dữ liệu và smoke nghiệp vụ. Lượt gần nhất đo 7,098 giây tới khi đọc được khoản công cuối cùng. |

![Grafana trên loopback hiển thị ba mẫu 0, 3 và 7, đường ngưỡng tại 5.](images/gd10-grafana.png)

### Timeline thu hồi tài khoản test

Các mốc dưới đây lấy từ đồng hồ đơn điệu của `invites.test.ts`. Mốc T bắt đầu sau khi chuẩn bị các phiên test. Ca cảnh báo tổng hợp trên dashboard và ca thu hồi tài khoản được chạy độc lập, không có webhook kích hoạt khóa tự động.

| Từ đầu ca | Quan sát |
| --- | --- |
| +0,573 giây | Đăng nhập sai trả 401. `LOGIN_FAILED / denied` có cùng request ID với phản hồi. Trường actor, resource và reason trống. |
| +3,296 giây | CLI đã khóa lời mời guest, thu hồi các phiên, đối chiếu mã thao tác với `INVITE_REVOKED / success`. Trước đó test đã xác minh CLI từ chối lệnh thu hồi thiếu xác nhận đích. |
| +6,321 giây | Access, refresh và đăng nhập mới của guest trả 401. Chạy lại provision giữ nguyên quyết định. Phiên member mở sẵn trả 200. |

Ca kế tiếp trong cùng test đăng xuất một phiên khác của member, đối chiếu `SESSION_REVOKED / success` với request ID. Access của phiên vừa đăng xuất trả 401, phiên member đối chứng tiếp tục trả 200.

### Kết quả phục hồi

| Chỉ tiêu | Mục tiêu lab đề xuất | Lượt 1 | Lượt 2 | Lượt 3 |
| --- | --- | --- | --- | --- |
| Thời gian phục hồi tới khi nghiệp vụ đạt | RTO ≤ 5 phút | 20,349 giây | 18,330 giây | 7,098 giây |
| Khoảng từ giao dịch mốc A được DB xác nhận đến sự cố mô phỏng | RPO ≤ 15 phút | 1,607 giây | 0,591 giây | 0,314 giây |
| Giao dịch mốc thiếu trên đích | Đối chiếu theo giao dịch | Chỉ thiếu B | Chỉ thiếu B | Chỉ thiếu B |

SHA-256 của dump trong lượt gần nhất là `25dcdd51629ad26af7fc34a6307893ea4780dbb9ef4ba8e102bdb3f1f89ab3b5`. Trước smoke, hai DB khớp dữ liệu của 2 hợp đồng, 1 lịch PT, 1 lớp và 0 khoản công. Trên DB đích, check-in giữ 10/10. PT đánh dấu đã dạy vẫn 10/10. Sau hai lần hội viên xác nhận cùng buổi, còn 9/10 và có đúng một khoản công 150.000 ₫. Số đo áp dụng cho fixture nhỏ trên máy này. [Quy trình và cách đo](backup-restore.md)

### Thẻ portfolio nháp

**Nhịp Club · Diễn tập bảo mật và phục hồi PostgreSQL**

Kiểm quyền nhân viên và quyền đọc InBody ở NestJS, đối chiếu theo NIST CSF 2.0. Trong lab, Prometheus và Grafana ghi nhận đợt tăng từ 3 lên 7 lần đăng nhập bị từ chối. Ở bài diễn tập tài khoản, sau 6,321 giây đã xác minh phiên bị khóa trả 401 và phiên đối chứng vẫn hoạt động. Gitleaks quét mã nguồn, Playwright kiểm demo tĩnh. Với pg_dump và pg_restore, bản phục hồi gần nhất chạy lại được luồng QR, buổi PT và đúng một khoản công 150.000 ₫ sau 7,098 giây. [Ảnh dashboard đã lọc](images/gd10-grafana.png)

### Đối chiếu bàn giao

| Nhóm | Phần triển khai | Cách xác minh và kết quả | Còn thiếu ngoài lab |
| --- | --- | --- | --- |
| Protect | Thu hồi quyền hồ sơ khi gỡ vai trò, audit thay quyền, job Gitleaks | API cho phép đúng vai trò và từ chối sai chi nhánh/phân công. Hết quyền giữa phiên bị từ chối. Quét local đạt. | Kết quả GitHub Actions cho SHA phát hành. |
| Detect | Audit chọn trường an toàn, exporter loopback, rule và dashboard | Rule test đạt. Prometheus thực báo ở 7/5 phút và Grafana đọc được cùng giá trị. | Ngưỡng theo lưu lượng thật và bàn giao người trực. |
| Respond | CLI thu hồi có kiểm đích, audit cùng giao dịch, runbook | Guest access/refresh 401, member 200. Kiểm đối chứng logout theo family. | Nhật ký danh tính hạ tầng để quy thuộc cá nhân sử dụng CLI. |
| Recover | Dump, checksum, restore giao dịch đơn vào DB mới, kiểm nghiệp vụ | 7,098 giây tới hết smoke trong lượt gần nhất. Thiếu một mốc sau snapshot, khoảng đo 0,314 giây. | Kho sao lưu độc lập, lịch backup và phép đo với dung lượng vận hành. |
