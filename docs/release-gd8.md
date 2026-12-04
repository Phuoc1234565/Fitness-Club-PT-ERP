# GĐ8 · Nhịp Club trên portfolio

Nhánh phát triển từ GĐ7 `b303c33`. Khách theo một buổi tập trong khoảng 3–5 phút. Bản dành cho người được mời tiếp tục theo [runbook GĐ7](release-gd7.md).

**Trạng thái nghiệm thu.** Bản tĩnh qua 4/4 Playwright. E2E full-stack còn một ca lỗi khi người được mời tải lại ngay lúc mở trang hợp đồng. Chi tiết đối chứng có trong [tiến độ GĐ8](progress.md#gđ8--demo-portfolio-độc-lập). Nghiệm thu phát hành đang chờ xử lý ca reload lời mời.

## Đối chiếu với GĐ7

| Yêu cầu GĐ7 | Mã và kiểm thử ở mốc tham chiếu | Xử lý trong GĐ8 |
| --- | --- | --- |
| Năm bước công khai, 10/10 → 9/10 và một khoản công | `showcase.tsx`, `tests/showcase.spec.ts` | Hai bản dùng chung năm bước, số dư, lời giải thích và khung hiển thị. Nêu rõ thẻ gym tháng và gói PT ở bước mở gói. |
| Chia sẻ từng bước và điều hướng bàn phím | `main.tsx` đăng ký `/demo/*`. Logo về `/`, liên kết riêng về `/dang-nhap`. | Bản full-stack tiếp tục dùng các đường dẫn GĐ7. Entry tĩnh dùng hash, thêm màn mở đầu và liên kết GitHub lấy từ remote của repo. |
| Buổi PT hai phía, Yoga đầy và lời mời giữ 10 phút | Kịch bản invite trong `docs/demo-script.md`, API và test lịch tuần. Showcase công khai GĐ7 chỉ có luồng PT. | Cuối hành trình tĩnh có nhánh tùy chọn với bốn trạng thái Yoga minh họa. |
| Phân tách phiên khách và người được mời | `main.tsx` đặt `restore()` trong App ở route riêng. Entry dashboard còn nhập Query, API và module nghiệp vụ. `ui.tsx` dùng bảng nhãn của API. | Entry tĩnh nhập trực tiếp khung, dữ liệu mẫu và logo dùng chung. Preview chỉ phục vụ bản build. |

## Build và mở local trên Windows

Dùng Node 24 và npm 11, chạy từ thư mục gốc. Trên checkout mới dành riêng cho bản tĩnh, cài dependency frontend từ lockfile như sau.

```powershell
npm.cmd ci --ignore-scripts --workspace @club/web
npm.cmd run build:showcase
npm.cmd run preview:showcase
```

Mở [bản xem trước trên máy](http://127.0.0.1:4178/). Preview giữ terminal tới khi nhấn Ctrl+C. Nếu cổng đang bận, kiểm tra phiên preview đang mở. Build tĩnh dùng cấu hình Vite riêng với asset tương đối. Thư mục phát hành là **`apps/web/showcase/dist/`**, gồm index.html, favicon, CSS và JavaScript. Lệnh này chạy độc lập với cấu hình môi trường, generate Prisma, migrate, seed và các tiến trình backend.

## Duyệt bản build

1. Mở trang đầu và chọn **Bắt đầu demo**. Check-in và PT báo đã dạy đều giữ 10/10. Hội viên xác nhận thì còn 9/10. Quản lý thấy một khoản 150.000 ₫.
2. Copy [bước hội viên xác nhận](http://127.0.0.1:4178/#/xac-nhan) từ thanh địa chỉ sang tab mới. Reload, chuyển bước, dùng Back/Forward. Thử `#/buoc-khong-co` rồi quay về màn mở đầu.
3. Ở bước tiền công, mở **Thử hàng chờ lớp Yoga**. Minh xếp hàng, An hủy, Minh được giữ suất 10 phút và nhận suất. Có thể xem lại từ đầu.
4. Để chạy Playwright tĩnh sau khi build, dùng môi trường phát triển có devDependencies ở root (`npm.cmd ci` trên checkout phát triển). Chạy `npm.cmd run test:showcase`. Test tự phục vụ output dưới `/nhip-club/` tại cổng 4179 và dùng Edge trên Windows hoặc Chromium do Playwright quản lý. Ở CI, job `showcase` cài dependency với lifecycle script tắt và chạy độc lập trên runner riêng.
5. Đối chiếu ảnh chụp tại [desktop 1280 px](images/gd8-desktop.png) và [mobile 390 px](images/gd8-mobile.png).

## Khi Phước duyệt phát hành

- Chọn một nơi phục vụ tệp tĩnh miễn phí. Xác nhận trước hạn mức dung lượng/băng thông, HTTPS, quyền phụ trách, URL gốc hoặc thư mục con và khả năng giữ bản trước. Chốt đích và quyền đưa bản lên với Phước.
- Ghi SHA đã duyệt. Build từ đúng SHA, lưu bản sao output kèm SHA ở nơi quản lý bản phát hành. Chỉ đưa **nội dung** của `apps/web/showcase/dist/` lên đích. Hash routing cho phép mở link từng bước khi máy chủ chỉ phục vụ tệp.
- Trên URL thực, kiểm lại deep link, reload, favicon, network và hai kích thước màn hình. Sau khi duyệt URL thực mới gắn link **Xem demo Nhịp Club** vào portfolio.
- Nếu cần quay lui, khôi phục toàn bộ thư mục của SHA tốt trước đó hoặc chuyển về bản phát hành đã lưu trên host. Kiểm lại trang đầu và link bước đã chia sẻ. Nếu đây là lần phát hành đầu tiên, gỡ liên kết portfolio và thu hồi bản thử tại host.
