# Nhịp Club · Hồ sơ an ninh GĐ10

Phạm vi là web React, API NestJS, cụm PostgreSQL test và thư mục sao lưu của bài diễn tập. Khách xem bản tĩnh dùng dữ liệu minh họa. Môi trường có đăng nhập dùng tài khoản giả. Hồ sơ hiện tại và đích dưới đây đối chiếu theo NIST CSF 2.0. [NIST SP 1301](https://csrc.nist.gov/pubs/sp/1301/final)

| Tài sản | Dữ liệu cần bảo vệ | Kiểm soát trong lab |
| --- | --- | --- |
| Trình duyệt và web | Hồ sơ hội viên, phiên, QR dùng một lần | Cookie refresh giới hạn path, HttpOnly, Secure qua HTTPS. Demo tĩnh có entry và bộ test mạng riêng. |
| API nghiệp vụ | Chi nhánh, quyền nhân viên, phân công PT, số đo InBody | Nest dựng lại quyền theo phiên và vai trò hiện hành. Quyền đọc InBody phụ thuộc chủ hồ sơ hoặc phân công còn hiệu lực. |
| PostgreSQL | Hồ sơ, lịch, hợp đồng, thanh toán, số dư buổi, sổ công, audit | Kiểm phạm vi tại API. Giao dịch, khóa và unique key bảo vệ việc xác nhận lặp. Audit bảo mật lưu mã sự kiện, kết quả, thời điểm UTC và mã đối chiếu. |
| Kho bản sao | Toàn bộ dữ liệu và giá trị băm thông tin xác thực trong snapshot | Custom archive và checksum riêng trong thư mục tạm ngoài Git. Chỉ dùng fixture. Người vận hành kiểm đích mới trước khi restore. |

### Trách nhiệm

Phước là đầu mối chủ dự án để duyệt phạm vi quyền và chọn người vận hành. Trong lab, người vận hành có quyền CLI/kết nối DB đã cấp mới được thu hồi lời mời. Người trực lab đối chiếu cảnh báo và bằng chứng. Người được giao quyền tạo DB test và đọc bản sao thực hiện restore. Vai trò quản lý chi nhánh trong app chỉ phân công PT trong phạm vi cơ sở. Chưa có danh sách người trực, người thay ca, hay danh tính DBA production đã được xác nhận.

| Kết quả CSF | Hiện tại | Đích và khoảng trống |
| --- | --- | --- |
| Govern · GV.RR | Phân biệt người duyệt, người trực và người vận hành DB/CLI trong runbook | Ghi người nhận việc và người dự phòng theo từng ca nếu đưa vào vận hành. |
| Identify · ID.AM | Kiểm kê bốn tài sản ở trên và dữ liệu nhạy cảm đi qua chúng | Xác định chủ sở hữu, thời hạn giữ và xóa audit/bản sao cho môi trường thật. |
| Protect · PR.AA | Phạm vi truy cập được kiểm từ Nest. Rotation, logout, phân công PT và gỡ vai trò có hồi quy | Duyệt quyền vận hành trực tiếp trên DB và danh sách đặc quyền theo danh tính cá nhân. |
| Detect · DE.CM | Event có request ID, exporter đếm lỗi xác thực trong 5 phút, Prometheus đánh giá rule mỗi 15 giây | Hiệu chỉnh ngưỡng theo lưu lượng thực. Chưa đo độ bao phủ với sự cố thật. |
| Respond · RS.MA, RS.MI | Thu hồi lời mời bằng CLI, kiểm access, refresh và phiên đối chứng | Diễn tập bàn giao giữa hai người trực trên môi trường được duyệt. |
| Recover · RC.RP | Dump, kiểm SHA-256, restore sang DB tạo mới và kiểm QR, PT, tiền công | Kiểm kho bản sao độc lập, mã hóa, lịch backup và quy mô dữ liệu đại diện trước khi cam kết RTO/RPO. |

### Quyền hiện có tại API

| Vai trò | Phạm vi và thao tác | InBody | Bằng chứng chức năng |
| --- | --- | --- | --- |
| SUPER_ADMIN | Có thể chuyển giữa hai cơ sở và quản lý phân công | Vai trò quản trị đơn lẻ bị từ chối đọc số đo | `access.test.ts`, `progress.test.ts` |
| BRANCH_MANAGER | Xem workspace, phân công/thu hồi PT, xem công của cơ sở | Có thể quản lý phân công nhưng đọc số đo bị từ chối | `progress.test.ts`, `access.test.ts`, smoke trên DB phục hồi |
| SALES | Tạo hội viên vai trò MEMBER, bán hợp đồng và check-in ở cơ sở được gán | Không có quyền hồ sơ tập | Kiểm thành công cùng cơ sở và 403 khác cơ sở trong `access.test.ts`. `progress.test.ts` kiểm từ chối đọc/phân công. |
| TRAINER | Lịch và khoản công của mình, xác nhận đã dạy | Chỉ đọc/nhập cho hội viên đang được phân công tại cơ sở | `progress.test.ts` kiểm trước, sau phân công và sau thu hồi. `access.test.ts` kiểm cấm tạo hội viên. |
| MEMBER | Gói, QR, đặt lịch và xác nhận buổi của mình | Xem số đo của mình khi còn vai trò ở cơ sở hồ sơ | `progress.test.ts` kiểm chủ hồ sơ, hội viên khác và phiên đang mở sau khi gỡ vai trò. |

Repo chưa có API quản trị tổng quát để đổi vai trò nhân viên. Trong test, người vận hành đổi một phân quyền fixture tại DB. Trigger ghi phần gỡ và cấp cùng mã thao tác, sau đó Nest kiểm lại quyền của cùng phiên nhân viên. Lệnh bảo trì ngoài HTTP có mã tương quan do DB sinh. Trường actor để trống khi không có danh tính ứng dụng đã xác thực. Việc quy thuộc từng DBA vẫn cần nhật ký danh tính hạ tầng.
