# Super Prompt cho Codex: Fitness Club & PT ERP

## 1. Nhiệm vụ

Bạn là kỹ sư full-stack phụ trách xây dựng **Fitness Club & PT ERP**, một web app tiếng Việt quản lý chuỗi phòng gym, lớp nhóm và huấn luyện cá nhân. Đây là dự án độc lập, không sửa repo Portfolio-website hay bất kỳ dự án nào khác.

Tạo ứng dụng chạy thật với dữ liệu PostgreSQL, kiểm thử và tài liệu chạy local trên Windows. Không chỉ trả kế hoạch hoặc mã mẫu. Triển khai theo từng mốc có thể demo. **Ưu tiên MVP chạy trọn đầu cuối trước**; các mục nâng cao là phạm vi đầy đủ của dự án, không được thay bằng nút giả hay ghi là hoàn thành khi chưa làm.

Trước khi sửa: kiểm tra thư mục hiện tại, Git status, README/AGENTS.md nếu có, phiên bản Node/npm và khả năng kết nối cơ sở dữ liệu dev. Khi workspace đã có code, giữ thay đổi hiện có và dùng lockfile của repo. Nếu chưa có database, tiếp tục các phần không phụ thuộc, cung cấp hướng dẫn kết nối và ghi rõ phần E2E chưa kiểm chứng. Không cài dịch vụ hệ thống, bật Docker, chi tiền, đẩy GitHub hay deploy nếu người dùng chưa yêu cầu riêng.

## 2. Kiến trúc và công cụ

- **Frontend:** React, Vite, TypeScript strict, React Router, Tailwind CSS, shadcn/ui, TanStack Query, React Hook Form và Zod. Dùng FullCalendar cho lịch tuần và Recharts cho biểu đồ khi đến các mốc tương ứng. Ưu tiên nhập liệu dùng bàn phím, picker ngày giờ rõ ràng, xử lý trạng thái tải/rỗng/lỗi/thành công.
- **Backend:** NestJS modular monolith, REST /api/v1, PostgreSQL + Prisma ORM, migration có version, OpenAPI/Swagger cho dev. Controller điều phối HTTP, service quản lý nghiệp vụ, dữ liệu truy cập qua Prisma; không rải phép tính nghiệp vụ trong UI.
- **Nâng cao:** Redis + BullMQ cho nhắc lịch, retry và task nền; Socket.io cho thông báo tại quầy. Chỉ thêm đúng giai đoạn, không bắt MVP khởi động các dịch vụ này. Database là nguồn sự thật; sự kiện realtime chỉ báo thay đổi và UI tải lại dữ liệu cần thiết.
- **Máy dev Windows:** Ưu tiên npm workspaces, PostgreSQL sẵn có hoặc database dev riêng do người dùng cấu hình, không bắt buộc Docker. Redis opt-in. Không dựng Kubernetes/microservices. Chốt phiên bản tương thích dựa trên môi trường và tài liệu chính thức, ghi lại bằng engines/lockfile.
- Lưu giờ UTC, hiển thị Asia/Ho_Chi_Minh, dùng khoảng thời gian nửa mở [bắt đầu, kết thúc) để hai buổi nối tiếp nhau không bị tính trùng. Tiền VND lưu số nguyên hoặc Decimal đúng độ chính xác, không cộng tiền bằng số thực JavaScript.

### Cấu trúc repo tham chiếu

~~~text
fitness-club-erp/
  apps/
    web/
      src/
        app/                  # router, providers, layouts, styles
        components/           # UI dùng chung
        features/
          auth/ dashboard/ branches/ members/ memberships/
          check-in/ schedule/ pt/ progress/ finance/
        lib/                  # API client, date/format, error mapping
    api/
      prisma/
        schema.prisma
        migrations/
        seed.ts
      src/
        config/
        common/               # guards, filters, validation, request ID
        modules/
          auth/ users/ branches/ members/ plans/ memberships/
          payments/ check-in/ classes/ waitlist/ pt/ measurements/
          workouts/ commissions/ reports/ notifications/ audit/
        main.ts
      test/
  packages/
    contracts/                # kiểu công khai/schema, không chia sẻ Prisma models
  docs/
    architecture.md
    data-model.md
    domain-rules.md
    demo-script.md
    progress.md
  .env.example
  .gitignore
  package.json
  package-lock.json
  README.md
~~~

Giữ cấu trúc linh hoạt: chỉ tạo module nâng cao khi bắt tay làm, không tạo file rỗng cho đủ cây thư mục. Có scripts npm cho dev, build, lint, typecheck, test, db:generate, db:migrate và db:seed; ghi lệnh chạy bằng npm.cmd trong README nếu PowerShell chặn npm.ps1.

## 3. Phân quyền và màn hình

Cho phép tài khoản nhân viên được gán vai trò theo chi nhánh. Kiểm tra phía API cả quyền thao tác lẫn phạm vi tài nguyên; không tin branchId hoặc role do trình duyệt gửi. Truy vấn danh sách, chi tiết, thống kê và export đều phải lọc theo cùng phạm vi.

| Vai trò | Chức năng và màn hình |
| --- | --- |
| SUPER_ADMIN | Dashboard toàn chuỗi, danh sách chi nhánh, người dùng và quyền, cấu hình gói, quy tắc hoa hồng, nhật ký. Không mở dữ liệu InBody mặc định. |
| BRANCH_MANAGER | Dashboard cơ sở, lịch lớp/HLV/phòng, quản lý nhân viên, duyệt bảo lưu/chuyển nhượng, xử lý ngoại lệ buổi PT và đối soát tại chi nhánh được gán. |
| SALES | Quầy check-in, hồ sơ hội viên nghiệp vụ, lập hợp đồng/ghi nhận thanh toán/gia hạn, xem hoa hồng của mình. Không xem dữ liệu cơ thể hoặc nhật ký tập riêng. |
| TRAINER | Lịch rảnh, lịch PT và lớp phụ trách, đánh dấu đã dạy/no-show, giáo án, nhập InBody cho hội viên được phân công, xem tiền công của mình. |
| MEMBER | Trang chủ mobile, QR của tôi, lịch tập, đặt PT/lớp, gói của tôi, thanh toán, yêu cầu bảo lưu, xác nhận buổi tập, tiến độ của chính mình. |

Thiết kế hai bố cục: **workspace nhân viên** dùng sidebar, bảng dữ liệu và lịch; **cổng hội viên** ưu tiên mobile, các nút QR và Đặt lịch ở vị trí dễ bấm. Gợi ý hình ảnh: nền than/xanh đêm, điểm nhấn lime, trạng thái success/warning/error có nhãn chữ, tránh neon tràn màn hình. Chuyển cảnh nhẹ, tôn trọng reduced motion, có focus rõ, responsive từ 360px; thử trên màn hình 390px và desktop. Quầy có phản hồi ngay bằng chữ + màu; âm báo chỉ sau tương tác/bật âm thanh, không phụ thuộc màu hay âm thanh để hiểu kết quả.

## 4. Quy tắc nghiệp vụ

### 4.1 Gói tập, hợp đồng, thanh toán

- Gói thời hạn (ví dụ 1/6/12 tháng) và gói PT theo số buổi (ví dụ 10/30/50), có phạm vi một chi nhánh hoặc toàn chuỗi, điều kiện lớp nhóm, giá và tiền tệ. Khi tạo hợp đồng, chụp lại giá/quyền lợi/đơn vị thời hạn, không đọc lại giá hiện hành để tính hợp đồng cũ.
- Hợp đồng: PENDING_PAYMENT → ACTIVE → FROZEN → ACTIVE; các trạng thái kết thúc như EXPIRED, CANCELLED và TRANSFERRED. Tính ngày hết hạn nhất quán theo múi giờ và xét thời gian thực tại API, không phụ thuộc job chạy đúng phút. Chặn các thay đổi không hợp lệ. Lưu lần thay đổi, người thao tác và lý do.
- Bảo lưu có yêu cầu, phê duyệt, giới hạn số ngày và không chồng khoảng; cộng bù đúng số ngày duy nhất, chỉ một lần. Chuyển nhượng có người nhận, số buổi/thời hạn còn lại, phí cấu hình, duyệt và lưu lịch sử; không để hai người cùng dùng quyền lợi cũ.
- MVP dùng thanh toán giả lập, ghi nhãn rõ. Callback thật là mốc sau: adapter nhà cung cấp, xác minh nguồn theo tài liệu của nhà cung cấp, đối chiếu mã đơn/số tiền/tiền tệ và chống xử lý lặp bằng unique key + transaction. Không kích hoạt hợp đồng dựa trên ảnh chuyển khoản hoặc tín hiệu từ client. Hoàn tiền lưu khoản điều chỉnh và lý do.
- Xuất PDF hợp đồng từ dữ liệu đã chụp lại; hỗ trợ phông tiếng Việt. Không gọi PDF tự sinh là đã ký điện tử. Chữ ký điện tử và VietQR thật chỉ tích hợp ở sandbox hoặc với cấu hình được chủ dự án cung cấp, không đưa bí mật vào repo.

### 4.2 QR check-in

- Hội viên đăng nhập mới nhận mã ngắn hạn. Dùng token ngẫu nhiên khó đoán, lưu giá trị băm phía server, hết hạn sau 30 giây theo đồng hồ server và chỉ dùng một lần. Mã không chứa họ tên, dữ liệu sức khỏe hoặc thông tin hợp đồng. Giao diện hiện đồng hồ đếm ngược và tự lấy mã mới, không giữ QR cũ còn khả dụng ngoài chính sách.
- Quầy xác thực quyền lễ tân và chi nhánh, kiểm tra hợp đồng/hạn/quyền vào cửa, rồi đánh dấu mã đã dùng và tạo check-in trong cùng giao dịch. Hai yêu cầu đồng thời dùng cùng mã chỉ một yêu cầu thành công. Log kết quả và mã lý do, không log token thô. Khi thất bại không khẳng định đã vào cửa.
- Demo bằng webcam trên môi trường hỗ trợ camera, và có cách nhập token thử chỉ bật ở local demo. Sau check-in hiển thị tên/ảnh mẫu, không phát dữ liệu cho quầy chi nhánh khác.
- **Quét vào cửa không trừ buổi PT.** QR ngắn hạn và chống dùng lại giảm gian lận nhưng không ngăn tuyệt đối ảnh bị chia sẻ trước lần quét đầu; lễ tân vẫn có thể đối chiếu ảnh hội viên.

### 4.3 Lịch lớp, hàng chờ và lịch PT

- Lớp có phòng, loại lớp, HLV, sức chứa và ca lịch; chặn trùng phòng/HLV, đặt chỗ trùng và vượt số chỗ. Tính cả suất đang được giữ trong hàng chờ. Dùng giao dịch PostgreSQL với khóa hàng hoặc ghi có điều kiện; dùng ràng buộc unique cho phạm vi phù hợp. Không dùng bộ đếm frontend hoặc Redis làm lớp bảo vệ duy nhất.
- Khi lớp đầy, tạo hàng chờ FIFO. Có người hủy thì giữ 1 suất cho người đầu hàng 10 phút; hết hạn chuyển người tiếp theo. Xác nhận sau khi hết hạn không thành công. State gợi ý: WAITING, OFFERED, CONFIRMED, EXPIRED, CANCELLED. Có test cho race giữa nhận suất và job thu hồi.
- PT có lịch rảnh, ngoại lệ nghỉ và lịch xác nhận. Kiểm tra slot nằm trong giờ rảnh và không chồng cả người tập lẫn PT; dùng khóa/giao dịch hoặc ràng buộc khoảng thời gian của PostgreSQL với migration rõ ràng. Nếu có giữ buổi, hiển thị rõ số đã giữ và số còn có thể đặt.
- Trạng thái buổi gợi ý: BOOKED → AWAITING_MEMBER_CONFIRMATION → COMPLETED; nhánh CANCELLED và NO_SHOW theo chính sách. PT đánh dấu đã dạy, hội viên xác nhận. Khi hoàn tất, trừ đúng một buổi, tạo khoản công PT và audit trong cùng giao dịch. Dùng sổ biến động cộng/trừ không âm, unique theo buổi và loại hiệu ứng; gọi lại không trừ/tính tiền lần hai.
- Hủy đúng hạn trả phần đang giữ; hủy muộn/no-show theo chính sách được cấu hình, không tự sinh tiền công nếu chính sách chưa quy định. Đổi lịch do phòng/PT không làm mất buổi. Nếu hội viên không phản hồi hoặc tranh chấp, quản lý xử lý có lý do, không sửa ngầm lịch sử.

### 4.4 InBody, giáo án, tài chính

- InBody theo ngày đo: cân nặng, mỡ cơ thể %, cơ xương, BMI, mỡ nội tạng nếu có; rõ đơn vị, biểu đồ lịch sử, không suy diễn hay chẩn đoán sức khỏe. Giáo án lưu bài tập, hiệp/lần, mức tạ và ghi chú. Chỉ chủ hồ sơ và PT đang được phân công có quyền truy cập; dùng dữ liệu giả khi demo.
- Sales: hoa hồng theo bậc doanh số, ghi rõ cách tính theo phần vượt bậc hoặc toàn doanh số trước khi code; snapshot quy tắc áp dụng. PT: đơn giá theo bậc/chính sách tại thời điểm phát sinh. Khi hoàn tiền, tạo bút toán điều chỉnh, không xóa dòng cũ. Kỳ đối soát: DRAFT → APPROVED → PAID, nhật ký duyệt và chi trả.
- Dashboard theo thời gian và chi nhánh: hội viên hoạt động, gói sắp hết hạn, lượt check-in theo giờ, doanh thu đã thu và hoàn, tỷ lệ gia hạn với mẫu số ghi rõ. Export Excel/PDF đúng bộ lọc và quyền, không lộ InBody trong báo cáo kinh doanh. Nhắc lịch trước 1 giờ bằng thông báo nội bộ trước; email ở giai đoạn sau, test bằng kênh giả lập.

## 5. Data model và API tối thiểu

Mỗi bảng cần PK/FK, timestamps và quan hệ rõ ràng. Dùng Mermaid ERD trong docs, ghi rõ bảng thuộc MVP/giai đoạn sau.

- Danh tính: User, RoleAssignment, Branch, MemberProfile, TrainerProfile, TrainerAssignment, RefreshSession.
- Gói và tiền: Plan, PlanBranch, MembershipContract, MembershipChangeRequest, Payment, ContractDocument; unique theo giao dịch nhà cung cấp.
- Lịch: Room, ClassSession, ClassBooking, WaitlistEntry, TrainerAvailability, PtBooking, SessionLedger; index theo branch/trainer/member + thời gian, unique cho đặt chỗ và khoản trừ theo buổi.
- Ra vào và quản trị: CheckInToken, CheckInLog, BodyMeasurement, WorkoutPlan, CommissionEntry, SettlementPeriod, Notification, AuditLog. Soft-delete hoặc khóa bản ghi ở nơi lịch sử cần giữ; không cascade xóa giao dịch khi xóa tài khoản.

API gợi ý: auth/login, auth/refresh, auth/logout, me; branches, members, plans, contracts, contracts/:id/payments; check-in/tokens và check-in/scan; classes/:id/bookings, classes/:id/waitlist; pt/availability, pt/bookings, pt/bookings/:id/trainer-complete, pt/bookings/:id/member-confirm; commissions, reports. Định danh nội bộ có thể dùng UUID, yêu cầu ghi dữ liệu được validate và lỗi có error code ổn định, message tiếng Việt phía UI, request ID để tra log. Trả 401 khi chưa đăng nhập, 403 khi không được phép, 409 khi xung đột trạng thái/slot, không lộ tài nguyên ngoài phạm vi.

## 6. Bảo mật và quyền riêng tư

- Băm mật khẩu bằng thư viện tiêu chuẩn. Access token ngắn hạn giữ trong memory; refresh token trong cookie HttpOnly/Secure ở HTTPS, SameSite phù hợp, rotation và thu hồi khi logout hoặc phát hiện dùng lại. Cookie và CORS theo origin rõ ràng; có biện pháp chống CSRF cho luồng dựa vào cookie. Không lưu token trong localStorage và không đưa thông tin xác thực vào URL/log.
- Rate limit cho đăng nhập, phát QR và đặt chỗ; MVP cấu hình phù hợp một instance, tăng lên Redis khi chạy nhiều instance. Audit ghi nối tiếp cho thao tác nhạy cảm, không có API sửa/xóa audit thông thường; không tuyên bố nhật ký bất biến nếu hạ tầng chưa đảm bảo. HTTPS, nguyên tắc ít quyền nhất và không log dữ liệu nhạy cảm; giai đoạn nâng cao dùng mã hóa xác thực cho trường nhạy cảm với quản lý/luân chuyển khóa.
- Seed chỉ chứa email, ảnh, thông tin đo và giao dịch giả; mode demo chỉ bật bằng cấu hình tường minh trong môi trường dev/test. Không cho seed demo hoặc endpoint mô phỏng chạy trên production. Không xuất dữ liệu cá nhân thật trong README, ảnh chụp, fixture hoặc file .env.

## 7. Thứ tự thực thi

1. **Mốc A · Nền tảng:** workspace + cấu hình + schema/migration + seed hai chi nhánh, auth và 5 vai trò, menu theo vai trò, dashboard khung và kiểm tra phân quyền. Thêm README chạy local ngay.
2. **Mốc B · MVP chạy trọn:** gói PT 10 buổi/tối thiểu hai loại gói, hợp đồng và thanh toán demo, lịch PT, QR quầy, hai bên xác nhận, số buổi từ 10 xuống 9 và khoản công xuất hiện đúng một lần. Thêm lớp nhóm đơn giản và giữ chỗ không vượt sĩ số. Thêm test nghiệp vụ trước khi chuyển mốc.
3. **Mốc C · Vận hành chi nhánh:** hàng chờ, lịch tuần, đổi lịch/no-show, duyệt ngoại lệ, bảo lưu/chuyển nhượng, báo cáo chi nhánh.
4. **Mốc D · Hoàn thiện portfolio:** InBody/giáo án, đối soát, export, PDF hợp đồng, BullMQ/Redis, Socket.io và thông báo. Tích hợp thanh toán thật sau cùng khi có sandbox/cấu hình; nếu chưa có, ghi rõ giới hạn và duy trì demo giả lập chạy được.

Sau mỗi mốc chạy lint, typecheck, test và build phần liên quan; cập nhật docs/progress.md với mục đã xong, lệnh đã chạy/kết quả và bước tiếp theo. Không sửa test để che lỗi. Khi bị chặn bởi môi trường, không báo test pass; ghi phần đã kiểm chứng và lệnh để tiếp tục.

## 8. Tiêu chí nghiệm thu và demo 5 phút

- Unit test: tính hạn/bảo lưu, chính sách hủy, tiền công và hoàn tiền. Integration test trên PostgreSQL test: hai người tranh suất cuối, đặt trùng PT, QR hết hạn và dùng lặp, sai chi nhánh, xác nhận đồng thời, khóa quyền xem InBody, giành suất từ hàng chờ, callback thanh toán đến hai lần ở mốc có adapter. Không thay test đồng thời bằng mock.
- E2E bằng Playwright: đăng nhập hai vai trò, bán gói, tải lại vẫn còn dữ liệu, đặt lịch, check-in, hoàn tất buổi, thấy 9/10 buổi và đúng một dòng tiền công. Có test giao diện mobile, tab/keyboard, trạng thái lỗi và rỗng. CI chỉ dùng database test riêng, không cần bí mật production.
- Seed hai chi nhánh giả (ví dụ Thủ Dầu Một và Quận 1), một lễ tân, một quản lý, một PT, hai hội viên và một lớp Yoga. Có account cho đủ 5 vai trò; hướng dẫn rõ đây là tài khoản dev.
- Demo: lễ tân tạo gói và xác nhận thanh toán mô phỏng → hội viên lấy QR trên mobile → quầy check-in, số buổi vẫn 10 → đặt giờ PT và thử đặt trùng → PT đánh dấu, hội viên xác nhận → số buổi 9, đối soát thấy đúng một khoản. Ở mốc nâng cao, thêm cảnh lớp đầy → người khác hủy → hàng chờ nhận suất; thêm một điểm InBody và kiểm tra Sales không có quyền xem.
- Bàn giao README có sơ đồ kiến trúc, lệnh từ clone đến chạy, biến môi trường mẫu, migrate/seed, dữ liệu giả, kịch bản demo và ảnh do app chạy thật tạo ra. Không công bố link, push hoặc deploy khi chưa được yêu cầu.

**Bắt đầu ngay:** xác định workspace và công cụ hiện có, ghi kế hoạch ngắn vào docs/progress.md, rồi triển khai mốc A và luồng MVP mốc B. Khi kết thúc phiên, báo đúng những gì đã chạy, các test thực sự qua và phần còn thiếu.
