# Mô hình dữ liệu

## Mốc A và B

```mermaid
erDiagram
  Branch ||--o{ RoleAssignment : phan_quyen
  User ||--o{ RoleAssignment : dam_nhiem
  User ||--o{ RefreshSession : dang_nhap
  User ||--o| MemberProfile : hoi_vien
  Branch ||--o{ MemberProfile : quan_ly
  Branch ||--o{ Plan : ban
  Plan ||--o{ MembershipContract : chup_quyen_loi
  MemberProfile ||--o{ MembershipContract : so_huu
  MembershipContract ||--o| Payment : thu_tien
  User ||--o{ TrainerAvailability : gio_ranh
  User ||--o{ TrainerLeave : nghi
  MembershipContract ||--o{ PtBooking : giu_buoi
  User ||--o{ PtBooking : huan_luyen
  PtBooking ||--o| SessionLedger : tru_buoi
  PtBooking ||--o| CommissionEntry : tinh_cong
  MemberProfile ||--o{ CheckInToken : cap_ma
  MemberProfile o|--o{ CheckInLog : vao_cua
  Room ||--o{ ClassSession : to_chuc
  ClassSession ||--o{ ClassBooking : giu_cho
  MemberProfile ||--o{ ClassBooking : dang_ky
  User ||--o{ AuditLog : thao_tac
```

PT là User có RoleAssignment TRAINER. Gói một cơ sở dùng branchId, gói toàn chuỗi dùng chain. Khi bán, hợp đồng chụp tên gói, loại, số buổi, số tháng, giá, tiền tệ và quyền vào cửa/lớp nhóm.

## Vận hành và báo cáo

GĐ3 đã bổ sung hàng chờ, yêu cầu thay đổi hợp đồng và lịch sử xử lý ngoại lệ. GĐ4 đã bổ sung phân công PT–hội viên, số đo, giáo án, xuất chứng từ và kỳ đối soát.


## Bổ sung GĐ4

`Plan.kind=DAY` không dùng số tháng, số buổi bằng 0. `MembershipContract.kind` được chụp khi bán; thanh toán mô phỏng kích hoạt mốc bắt đầu và mốc kết thúc sau 24 giờ trong UTC. Kiểm tra quyền sử dụng dùng khoảng nửa mở; đúng mốc kết thúc là hết hạn. `Plan.publicListing` mặc định tắt.

```mermaid
erDiagram
  BRANCH ||--o{ TRAINER_ASSIGNMENT : scopes
  USER ||--o{ TRAINER_ASSIGNMENT : trains
  MEMBER_PROFILE ||--o{ TRAINER_ASSIGNMENT : assigned
  USER ||--o{ BODY_MEASUREMENT : records
  MEMBER_PROFILE ||--o{ BODY_MEASUREMENT : owns
  USER ||--o{ WORKOUT_PLAN : authors
  MEMBER_PROFILE ||--o{ WORKOUT_PLAN : follows
```

Phân công lưu lịch sử thu hồi bằng cờ enabled. Số đo dùng ngày lịch Việt Nam định dạng ISO; nhật ký thao tác không ghi giá trị số đo. Giáo án lưu danh mục bài, hiệp/lần và tải. Báo cáo cơ sở tính trực tiếp trên thanh toán mô phỏng và log check-in đã chấp nhận, không đọc bảng số đo.

## Kế toán và thông báo GĐ4

- Payment giữ nguyên bản ghi thu; PaymentRefund khóa theo paymentId, ghi hoàn toàn bộ một lần.
- SaleCommission lưu bút toán gốc và bút toán âm khi hoàn; unique theo (paymentId, adjustment). CommissionEntry tiếp tục giữ một dòng tiền công mỗi buổi PT hoàn tất.
- SettlementPeriod khóa theo (branchId, month), giữ snapshot từng người theo loại Sales/PT và trạng thái DRAFT → APPROVED → PAID. AuditLog ghi từng lần đổi trạng thái.
- Notification khóa theo (userId, eventKey), dùng lại khi bộ nhắc chạy lại. Khi đổi giờ hợp lệ, lịch mới được nhắc theo khóa mang giờ bắt đầu mới.

## Yêu cầu thanh toán GĐ5

Mỗi hợp đồng có thể có nhiều PaymentRequest theo thời gian và tối đa một yêu cầu PENDING. Mỗi yêu cầu có transactionId riêng, người lập, số tiền, tiền tệ và hạn. PaymentEvent lưu mã sự kiện duy nhất, kết quả thông báo và khóa ngoại đến yêu cầu. Payment giữ khóa duy nhất theo hợp đồng. Giá trị provider là DEMO cho thu tại quầy hoặc OFFLINE cho adapter nội bộ.
