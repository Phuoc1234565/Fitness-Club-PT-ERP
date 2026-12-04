import { CalendarCheck, CircleCheck, QrCode, Ticket, Wallet } from 'lucide-react';

// Public fictional records used by both walkthroughs.
export const steps = [
  {
    slug: 'goi-tap', role: 'Hội viên', title: 'Xem gói tập', icon: Ticket,
    subject: 'Gói PT cá nhân', value: '10/10 buổi',
    rows: [['Hội viên', 'An Lê'], ['Gym và lớp nhóm', 'Thẻ gym tháng'], ['Lịch đã đặt', 'PT cùng Hà · 08:00–09:00']],
    note: 'Thẻ gym tháng cho phép An tự tập và vào lớp nhóm. Gói PT tính riêng theo số buổi có huấn luyện viên.',
  },
  {
    slug: 'vao-cua', role: 'Quầy', title: 'Kiểm tra QR', icon: QrCode,
    subject: 'Số dư PT sau check-in', value: '10/10 buổi',
    rows: [['Hội viên', 'An Lê'], ['Chi nhánh', 'Nhịp Club · Cơ sở mẫu'], ['Giờ vào cửa', '07:52']],
    note: 'Quầy kiểm tra quyền vào cửa. Lượt vào giữ nguyên số buổi PT. Biểu tượng QR ở đây chỉ để minh họa.',
  },
  {
    slug: 'da-day', role: 'Huấn luyện viên', title: 'Ghi nhận đã dạy', icon: CalendarCheck,
    subject: 'Buổi PT của An', value: 'Chờ hội viên',
    rows: [['Huấn luyện viên', 'Hà Trần'], ['Buổi tập', '08:00–09:00 · Đã kết thúc'], ['Số dư PT', '10/10 buổi']],
    note: 'Sau giờ kết thúc, Hà đánh dấu đã dạy. Buổi tập chờ An xác nhận trước khi ghi công.',
  },
  {
    slug: 'xac-nhan', role: 'Hội viên', title: 'Xác nhận đã tập', icon: CircleCheck,
    subject: 'Gói PT cá nhân', value: '9/10 buổi',
    rows: [['Hội viên', 'An Lê'], ['Buổi PT', 'Đã hoàn tất'], ['Biến động', 'Trừ 1 buổi']],
    note: 'An xác nhận buổi vừa tập. Trong nghiệp vụ, sổ buổi và tiền công được ghi cùng một giao dịch.',
  },
  {
    slug: 'tien-cong', role: 'Quản lý', title: 'Đối chiếu tiền công', icon: Wallet,
    subject: 'Tiền công của Hà', value: '150.000 ₫',
    rows: [['Chi nhánh', 'Nhịp Club · Cơ sở mẫu'], ['Số bút toán', '1 khoản công PT'], ['Căn cứ', 'Buổi tập đã được hai phía xác nhận']],
    note: 'Quản lý đối chiếu khoản công theo buổi. Gửi lại xác nhận vẫn chỉ có một bút toán.',
  },
] as const;
