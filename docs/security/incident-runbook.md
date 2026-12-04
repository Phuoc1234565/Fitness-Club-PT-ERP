# Diễn tập thu hồi lời mời

Người trực dùng quy trình này cho tài khoản mẫu đã chỉ định. Cảnh báo đếm tổng lỗi đăng nhập. Tổng đó tự nó chưa xác định được tài khoản cần xử lý. [NIST SP 800-61 Rev. 3](https://csrc.nist.gov/pubs/sp/800/61/r3/final)

1. **Tiếp nhận.** Ghi giờ UTC, tên rule, cửa sổ 5 phút, giá trị, trạng thái datasource và môi trường. Đối chiếu với lịch test. Nếu datasource lỗi, xử lý lỗi thu thập trước khi kết luận.
2. **Phân loại.** Tách đợt thử đã lên lịch với sự kiện cần điều tra. Đối chiếu `LOGIN_FAILED` và request ID do API cấp với phản hồi lỗi đã lọc. Chỉ trích thời điểm, loại, kết quả và mã thao tác. Giữ dữ liệu vận hành trong phạm vi người được duyệt.
3. **Xác định thẩm quyền và đối tượng.** Người trực xác nhận với chủ đợt thử bí danh fixture, cụm DB và người được cấp quyền vận hành. Trong bài này đối tượng là `guest`, phiên đối chứng thuộc `member`. Nếu chưa xác định được đích hoặc người phụ trách, giữ trạng thái đang xác minh.
4. **Ngăn chặn.** Trong môi trường lời mời có cấu hình đích đã xác nhận theo bàn giao GĐ7, người vận hành chạy `npm.cmd run showcase -- check`, rồi `npm.cmd run showcase -- revoke guest`. Lệnh xác minh cơ sở, alias và DB trước khi khóa user, thu hồi các phiên và ghi `INVITE_REVOKED` trong một giao dịch. Đối chiếu mã CLI in ra với request ID trong audit. [Cấu hình đích và bàn giao lời mời](../release-gd7.md)
5. **Kiểm kết quả.** Với phiên thử đã mở, `GET /api/v1/me` và refresh của guest trả 401. Đăng nhập lại cũng trả 401. Phiên member đã tồn tại trả 200. Kiểm lần cấp lại fixture giữ nguyên quyết định thu hồi. Lưu trạng thái và thời gian từng bước.
6. **Kết thúc.** Người trực ghi kết quả, giới hạn điều tra và việc cần cải thiện. Với bài tập này, giữ tài khoản test đã thu hồi. Chỉ mở quy trình khôi phục dữ liệu khi có sự cố dữ liệu riêng. Bản tổng hợp và timeline đã đo ở [bằng chứng GĐ10](gd10-evidence.md).

### Chạy lại hai mức kiểm tra cảnh báo

Từ thư mục `monitoring`, chạy `promtool check config prometheus.yml` và `promtool test rules alerts.test.yml`. Bộ synthetic kiểm mức 4, mức 7 và trở lại 1 trong cửa sổ 5 phút. Rule bắt đầu báo từ 5. Nguồn của gauge là số sự kiện `LOGIN_FAILED` có thời điểm trong 5 phút vừa qua. Các yêu cầu lỗi schema, bị giới hạn tần suất hoặc bị chặn origin có mã xử lý riêng và nằm ngoài gauge này. [Cú pháp rule test của Prometheus](https://prometheus.io/docs/prometheus/latest/configuration/unit_testing_rules/)

Để mở dashboard, dùng ba terminal ở gốc repo và các binary Prometheus/Grafana có sẵn. Chọn **đích fixture đã phục hồi** do `test:recovery` vừa tạo. Cấp `LAB_DATABASE_URL` qua môi trường riêng của exporter, bằng kết nối loopback chỉ đọc được audit của lab. Collector tự đối chiếu tên DB khi scrape. Chạy lần lượt:

```powershell
node scripts/lab-metrics.mjs
```

```powershell
prometheus --config.file=monitoring/prometheus.yml --web.listen-address=127.0.0.1:9090 --storage.tsdb.path=.local/gd10-prometheus
```

```powershell
$env:NHIP_DASHBOARD_DIR = (Resolve-Path monitoring/grafana/dashboards).Path
$env:GF_PATHS_PROVISIONING = (Resolve-Path monitoring/grafana/provisioning).Path
$env:GF_PATHS_DATA = (New-Item -Force -ItemType Directory .local/gd10-grafana).FullName
# GF_SECURITY_ADMIN_PASSWORD được cấp riêng trước lần khởi tạo Grafana.
# GRAFANA_HOME trỏ tới thư mục giải nén của Grafana.
grafana server --homepath "$env:GRAFANA_HOME" --config (Resolve-Path monitoring/grafana/lab.ini).Path
```

Đăng nhập Grafana ở loopback cổng 3000, mở **Nhịp Club · Bảo mật lab**. Exporter chỉ nghe 127.0.0.1:9464. Cấu hình không có receiver gửi ra ngoài.

Để tái hiện đường biểu diễn, dùng kết nối ghi của người vận hành đến **DB đích mới sau restore**. Đối chiếu `SELECT current_database()` với tên đích do harness in ra và chờ gauge bằng 0. Ghi 3 sự kiện tổng hợp bằng câu SQL sau trên đích đã xác nhận.

```sql
INSERT INTO "AuditLog" (id, "updatedAt", action, "requestId", outcome)
SELECT gen_random_uuid()::text, now(), 'LOGIN_FAILED', gen_random_uuid(), 'denied'
FROM generate_series(1, 3);
```

Sau lần scrape và đánh giá kế tiếp, xác minh gauge bằng 3 và alert chưa bật. Trong cùng cửa sổ 5 phút, chạy lại với `generate_series(1, 4)`. Chờ scrape và đánh giá, xác minh gauge bằng 7 và alert chuyển sang `firing`. Để quan sát tự hồi phục, chờ các sự kiện ra khỏi cửa sổ rồi kiểm gauge và alert. Dừng ba tiến trình khi xong. Muốn chạy lại quy trình thu hồi với tài khoản giả mới, dùng `npm.cmd run test:integration -- invites.test.ts` trên cụm test.
