# Demo MVP trong 5 phút

Dùng ba phiên trình duyệt riêng cho lễ tân, hội viên Mai và PT Khánh. Mỗi phiên có cookie riêng. Chọn cơ sở Thủ Dầu Một.

1. Đăng nhập bằng `sales@club.example`. Vào **Hợp đồng**, chọn Mai Nguyễn và gói **PT cá nhân · 10 buổi**, lập hợp đồng, nhấn **Thu tiền mô phỏng**. Tải lại trang để thấy hợp đồng đã lưu. Có thể dùng **Tạo gói tập mới** nếu muốn tự đặt giá và quyền lợi.
2. Đăng nhập bằng `member@club.example`. Mở **QR của tôi**. Tại **Quầy check-in**, bật camera và quét mã. Khi chạy local demo có thể dán token thử. Quầy hiển thị tên hội viên và kết quả vào cửa. Mở **Gói của tôi** để xem 10/10 buổi.
3. Hội viên mở **Lịch PT** và chọn một giờ ngày mai trong ca 06:00–22:00, ví dụ 10:00. Mỗi buổi kéo dài 60 phút. Thử đặt lại cùng giờ để xem thông báo trùng. Lúc này gói còn 10 buổi, đang giữ 1 và có thể đặt thêm 9.
4. Đăng nhập bằng `trainer@club.example`. Mở **Lịch PT**, dùng **Mô phỏng đã dạy** để tua qua thời gian buổi tập trong demo. Khi đã qua giờ kết thúc, dùng **Đánh dấu đã dạy**.
5. Hội viên tải lại **Lịch PT** rồi nhấn **Xác nhận đã tập**. Mở **Gói của tôi** để thấy 9/10 buổi. Trong phiên PT, mở **Tiền công PT** để thấy đúng một khoản 150.000 ₫. Mỗi lần xác nhận được bảo vệ bằng giao dịch và khóa theo buổi.
6. Mở **Lớp nhóm** và đặt Yoga. Để thử hai người tranh suất cuối, bán thêm gói có quyền lớp nhóm cho Huy. Integration test thực hiện hai yêu cầu cùng lúc trên PostgreSQL riêng.

## Giao diện hội viên

Cổng hội viên có bố cục riêng: mở QR từ Trang chủ, xem gói và lịch, dùng thanh điều hướng dưới trên điện thoại. Khu lễ tân giữ sidebar và màn hình hợp đồng.

## Demo GĐ3

1. Tại **Hợp đồng**, lễ tân bán gói Sinh viên 200.000 ₫/tháng cho Mai và Huy, sau đó thu tiền mô phỏng. Mai mở QR và vào cửa ngay cả khi chưa đặt buổi tập.
2. Mở **Lịch tuần** tại Thủ Dầu Một. Chọn tuần có lớp Yoga mẫu (hai và ba ngày sau lần seed). Mai đặt suất cuối, Huy vào hàng chờ. Mai hủy chỗ. Huy mở lại lịch, chọn suất được giữ và nhấn **Nhận suất** trước khi hết 10 phút. Thử đổi sang lớp thứ hai.
3. Đặt một buổi PT tương lai bằng gói PT đang hoạt động. Trong lịch tuần, thử đổi vào khung giờ đã bận, rồi kiểm tra lịch cũ. Quản lý có thể xử lý ngoại lệ với lý do. Với buổi đã qua giờ bắt đầu, thử ghi nhận vắng mặt và kiểm tra số dư, tiền công.
4. Trong **Yêu cầu gói tập**, Mai chọn gói, ngày bắt đầu, ngày cuối cùng và lý do bảo lưu. Quản lý mở cùng màn hình để duyệt. Nếu kỳ bảo lưu ảnh hưởng lịch đã đặt, xử lý lịch trước. Thử quét QR trong kỳ bảo lưu bằng tài khoản chỉ có gói đó, rồi so sánh với hội viên còn gói khác có quyền vào cửa.
5. Trên một gói còn hiệu lực và chưa có lịch cần xử lý, Mai gửi yêu cầu chuyển cho `member2@club.example`. Huy xác nhận nhận gói. Quản lý nhập lý do rồi duyệt. Đối chiếu số dư ở cả hai tài khoản và khoản thu của hợp đồng ban đầu. Xem [quy ước nghiệp vụ](domain-rules.md).

### Ảnh demo GĐ2

![Hợp đồng giả lập tại quầy](images/hop-dong.png)

![Gói tập trên màn hình hội viên](images/goi-hoi-vien.png)

## Demo thanh toán GĐ5

1. Trong local demo, đăng nhập Sales, lập hợp đồng mới. Chọn **Tạo yêu cầu thanh toán giả lập**. Đối chiếu số tiền và hạn 15 phút. Chọn **Xem trạng thái yêu cầu** rồi tải lại. Trang vẫn hiển thị **Chờ thanh toán**.
2. Chọn **Về hợp đồng**, mở lại yêu cầu rồi thử **Mô phỏng thất bại**. Trang kết quả hiện **Thất bại**. Tạo yêu cầu mới trên cùng hợp đồng rồi thử **Mô phỏng hết hạn**.
3. Tạo yêu cầu lần nữa, chọn **Mô phỏng thành công**. Tải lại trang kết quả để thấy **Đã thanh toán**. Về hợp đồng, kiểm tra **Đang hoạt động** và thời hạn gói. Với vé ngày, thời hạn tính từ lúc ghi thu thành công.
4. Để demo hoàn tiền GĐ4, dùng một hợp đồng khác và chọn **Thu tiền mô phỏng** ngay tại quầy. Dùng quản lý ghi lý do hoàn theo điều kiện GĐ4. Adapter offline không liên hệ ngân hàng.

## Demo GĐ4

1. Mở `/` trong tab ẩn danh (không cần tài khoản). Xem **Vé gym 1 ngày**, **Sinh viên** và **Thẻ tập · 1 tháng** trước nhóm PT/Yoga. Chọn một gói → **Đăng ký tại quầy**. Đây là chỉ dẫn đăng ký, không phải thanh toán online.
2. Lễ tân đăng nhập tại `/dang-nhap`. Khách mới: vào **Hội viên → Tạo hội viên** ở quầy. Sau đó vào **Hợp đồng**, chọn hội viên và **Vé gym 1 ngày**, lập hợp đồng rồi nhấn **Thu tiền mô phỏng**. Hội viên mở **QR của tôi**. Quầy đúng chi nhánh kiểm tra được trong 24 giờ; ca quá hạn và sai chi nhánh được kiểm thử trên database test riêng.
3. Quản lý vào **Phân công PT** và gán Khánh cho Mai. PT mở **Hồ sơ tập luyện**, nhập một số đo giả và tạo giáo án. Mai mở **Tiến độ** để kiểm tra; tài khoản Sales, quản lý và hội viên khác không xem số đo của Mai.
4. Quản lý mở **Báo cáo chi nhánh**, chọn khoảng ngày bao gồm giao dịch ở bước 2 rồi tải CSV. Khoản thu hiển thị là mô phỏng, không phải tiền giao dịch thật.

## GĐ4 · Đối soát, báo cáo và nhắc lịch

1. Dùng Sales lập một vé hoặc gói thời hạn mới và thu mô phỏng. Hội viên đã mua có thể vào **Gói của tôi** để tải hợp đồng PDF.
2. Vào quản lý, chọn **Báo cáo chi nhánh**, lọc ngày rồi tải Excel hoặc PDF. Với gói chưa dùng và thu dưới 24 giờ, ghi lý do hoàn trong **Hợp đồng**, sau đó xem thu, hoàn và thu ròng. Không có chuyển tiền thật.
3. Vào **Đối soát**, chọn một tháng đã kết thúc, lập kỳ, duyệt rồi ghi nhận đã chi. Kỳ demo có thể rỗng nếu tất cả giao dịch nằm ở tháng hiện tại. Giao dịch cũ trước bản GĐ4 không được truy tính hoa hồng Sales.
4. Đặt một buổi PT hoặc lớp sắp bắt đầu trong vòng một giờ. Hội viên mở **Thông báo**; bộ xử lý cập nhật trong khoảng 30 giây. Quét QR ở một màn quầy để thấy danh sách lượt vào cập nhật ở màn quầy khác cùng chi nhánh.
