# GĐ9 · Duyệt bản tĩnh Nhịp Club

Ứng viên dành cho khách xem một buổi PT và hàng chờ Yoga bằng dữ liệu minh họa. Gói phát hành gồm HTML, CSS, JavaScript và favicon. Khách mở từng bước qua hash. Gói chạy độc lập với tài khoản, cookie phiên, API và PostgreSQL. Luồng có lời mời có quy trình riêng trong [bàn giao GĐ7](release-gd7.md). Chi tiết chuyển động, bàn phím và bộ dữ liệu chung nằm ở [bàn giao GĐ8](release-gd8.md).

## Build và preview trên Windows

Ứng viên đã đóng gói từ `f6ee43ef807a50fd48db9dc88a1152eb4a20499b`. File bàn giao `Nhip-Club-GD9-f6ee43e.zip` chứa thư mục `site/`, manifest SHA-256 và biên bản nghiệm thu. Có thể kiểm lại bản lưu bằng `Get-FileHash .\Nhip-Club-GD9-f6ee43e.zip` rồi đối chiếu với [ma trận GĐ9](progress.md#gđ9--nghiệm-thu-phiên-và-demo-tĩnh).

Từ gốc một checkout sạch, dùng Node 24 và npm 11. Trên checkout chỉ dành cho frontend, chạy:

```powershell
npm.cmd ci --ignore-scripts --workspace @club/web
npm.cmd run build:showcase
npm.cmd run preview:showcase
```

Mở [trang đầu local](http://127.0.0.1:4178/) hoặc [bước xác nhận](http://127.0.0.1:4178/#/xac-nhan). Vite phục vụ `apps/web/showcase/dist/`. Để chạy kiểm thử trên checkout phát triển có devDependencies ở root, dùng `npm.cmd run test:showcase` sau khi build. Playwright tự mở hai preview trên cổng 4180 và 4179 ở root và dưới `/nhip-club/`.

## Kiểm lại phiên trên checkout phát triển

Trong terminal test, trỏ `TEST_ADMIN_URL` và `DATABASE_URL` tới cụm PostgreSQL test biệt lập có quyền tạo DB. Harness cấp DB mới và chứng chỉ TLS loopback mỗi lượt, dùng origin và cổng động cho dữ liệu giả. Bật quan sát tùy chọn để ghi đường dẫn cho phép, thời gian tương đối (ms) và trạng thái trên trang của hội viên:

```powershell
$env:TEST_SESSION_TIMELINE = '1'
npm.cmd run test:e2e -- showcase.spec.ts
npm.cmd run test:e2e -- session-restore.spec.ts
npm.cmd run test:e2e -- session-restore.spec.ts --repeat-each=5
Remove-Item Env:TEST_SESSION_TIMELINE
```

Lệnh lặp tạo context trình duyệt mới cho mỗi ca. Với kịch bản QR dùng một buổi PT trên dữ liệu giả, chạy lại riêng lệnh `npm.cmd run test:e2e -- showcase.spec.ts` mỗi lượt để có database mới. Timeline theo dõi request của document. Khi dùng SharedWorker, xem request refresh ở công cụ dành cho worker hoặc log trạng thái của API test.

## Đóng gói theo commit

Tại gốc repo trên Windows có Edge, chạy các lệnh sau và lưu SHA vào biên bản duyệt. Có thể truyền một SHA đã chọn thay cho HEAD. Nếu npm cache đã có đủ gói trong lockfile, thêm `-Offline`.

```powershell
$sha = git rev-parse HEAD
.\scripts\package-showcase.ps1 -Revision $sha
```

Script xuất đúng Git tree vào thư mục tạm mới, cài frontend, build rồi chạy Playwright trên chính output đó. Bước rà output kiểm danh sách loại tệp, source map và các dấu hiệu cấu hình riêng, tài khoản hay mã server. Người duyệt đối chiếu cả nội dung minh họa hiển thị với kịch bản. Thư mục `Candidate` in cuối lệnh chứa:

- `site/` — toàn bộ tệp để đưa lên host.
- `SHA256SUMS` — SHA-256 theo đường dẫn tương đối từ `site/`.
- `acceptance.txt` — Git SHA, thời điểm, phiên bản công cụ và kết quả nghiệm thu.

Lưu cả thư mục ứng viên vào kho bản phát hành ngoài Git trước khi dọn thư mục tạm. Kiểm một bản sao trên Windows bằng lệnh sau trong thư mục ứng viên:

```powershell
Get-Content -LiteralPath SHA256SUMS | ForEach-Object {
    $hash, $name = $_ -split '  ', 2
    if ((Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path site $name)).Hash -ne $hash) {
        throw "Sai checksum: $name"
    }
}
```

## Đề xuất để Phước duyệt

Cloudflare Pages Free với Direct Upload phù hợp để đưa thủ công bản đã kiểm lên HTTPS. Phương thức kéo thả nhận một thư mục hoặc ZIP, giới hạn 1.000 tệp mỗi lần và 25 MiB mỗi tệp. Dự án Direct Upload có kiểu kết nối cố định, muốn tích hợp Git sau này cần dự án khác. Đối chiếu tài liệu ngày 03/12/2026. [Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) · [Hạn mức Pages](https://developers.cloudflare.com/pages/platform/limits/)

1. Phước duyệt SHA, bản xem local, tài khoản vận hành, gói Free và việc công khai dữ liệu minh họa. Kiểm lại giới hạn của tài khoản và trạng thái bản production trước đó. Lưu SHA, manifest và bản sao tốt trước lần đổi.
2. Sau khi có duyệt phát hành riêng, người vận hành đưa riêng nội dung `site/` lên đích đã thống nhất. Ghi URL HTTPS thực tế và mã deployment. Kiểm TLS, trang đầu, favicon, URL trực tiếp `/#/xac-nhan`, reload, Back/Forward, đường dẫn sai, ba viewport 360/390/1280 px, bàn phím, focus và reduced motion.
3. Thử năm bước và hàng chờ Yoga. Check-in giữ 10/10, xác nhận còn 9/10, đối soát hiện một khoản 150.000 ₫. Trong hồ sơ trình duyệt sạch, xem Console, cookie và Network. Chỉ trang và tài nguyên tĩnh cùng host được tải khi đi qua kịch bản.
4. Nếu smoke lỗi, quay về production deployment tốt còn lưu trên Pages hoặc đưa lại nguyên gói có checksum đã lưu. Chạy lại smoke trước khi chấp nhận URL. Với lần đầu, thu hồi bản thử nếu cần. [Quay lui trên Pages](https://developers.cloudflare.com/pages/configuration/rollbacks/)
5. Sau khi Phước duyệt URL thật, mới dùng thẻ bên dưới cho bước portfolio riêng. Khi cập nhật portfolio, kiểm nút tải CV thực sự tải được bản PDF đã duyệt.

## Thẻ portfolio

### Nhịp Club · Quản lý buổi tập cá nhân

Theo một buổi tập từ lúc hội viên quét QR vào cửa đến khi quản lý đối chiếu tiền công. Check-in giữ nguyên 10 buổi. Sau khi PT và hội viên cùng xác nhận, gói còn 9 buổi và ghi nhận một khoản công 150.000 ₫.

Demo tương tác minh họa bằng dữ liệu mẫu. Bản tĩnh dùng React, TypeScript và Vite. Ứng dụng nghiệp vụ dùng NestJS, Prisma và PostgreSQL.

**Xem demo Nhịp Club** · [Mã nguồn GitHub](https://github.com/Phuoc1234565/Fitness-Club-PT-ERP)
