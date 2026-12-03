# Coffee Management System
Bài tập lớn Ứng dụng tin học trong kế toán — nhóm 4 thành viên.
POS tích hợp gọi món QR tại bàn và quản lý hóa đơn, nguyên liệu, thu chi, doanh thu, giá vốn, lợi nhuận. Hai giao diện dùng chung Next.js API và Supabase PostgreSQL, Auth, Realtime.
## Bắt đầu
1. Cài Node.js LTS tương thích Next.js 16, Git, VS Code/Codex.
2. Giải nén ZIP, mở thư mục chứa package.json trong Codex.
3. Đọc AGENTS.md, MASTER_PROMPT.md, PROGRESS.md và docs/01–16.
4. Chạy npm ci (hoặc npm install nếu chưa có lockfile), npm run lint, npm run typecheck, npm run build, npm run dev; mở http://localhost:3000.
5. Mở `/login` để đăng nhập nhân viên sau khi kết nối Supabase và tạo tài khoản. Xem [PROGRESS.md](PROGRESS.md) để biết kết quả kiểm thử đã thực hiện.
## Dự án
- docs: 16 đặc tả; references: tài liệu bàn giao và tài liệu nhóm tự bổ sung.
- `src/app/(customer)` chứa trang chủ, thực đơn đọc Supabase, giỏ hàng, xác nhận đặt món và theo dõi đơn. Khách xem thực đơn mà không cần tài khoản.
- `src/app/admin` chứa bảng điều khiển, danh sách nhân viên và các trang quản lý danh mục, đồ uống, topping, bàn và phiên QR. `src/app/api` phục vụ xác thực, hồ sơ, thực đơn và xác minh QR.
- `src/components/ui` chứa các component shadcn/ui và trạng thái dùng chung. Xem [đặc tả giao diện](docs/08_UI_UX_DESIGN.md) để biết token, cấu trúc và ảnh chụp.

## Kiểm thử giao diện

Chạy `npm run build` trước Playwright. `npm run test:e2e` chạy trên bản production cục bộ với Supabase Auth và các điểm kết nối HTTP giả lập. Các truy vấn menu và bàn trong bộ này chạy SQL trên PGlite đã áp dụng migration. `npm run test:db` kiểm tra ràng buộc và quyền PostgreSQL, `npm run test:auth` chạy riêng hồi quy xác thực, và `npm run test:ui` chạy riêng bộ giao diện Phase 4. Dùng `npx playwright install chromium` để cài trình duyệt hoặc đặt `PLAYWRIGHT_CHANNEL=chrome` để dùng Chrome đã cài.

Dashboard hiển thị số đơn, đơn gần đây và trạng thái vận hành trong phạm vi quyền. Phase 6 có giỏ hàng và theo dõi đơn QR. Phase 7 kết nối đơn khách với bảng đơn nhân viên. Phase 8 bổ sung QR mô phỏng, xác nhận tiền mặt, hoàn tiền trước pha chế và đọc hóa đơn nội bộ của đơn đủ điều kiện.
## Git
Nếu ZIP không chứa .git, chạy git init, git add ., git commit -m "chore: initialize coffee management system". Tạo repository riêng trên GitHub nếu cần cộng tác. Không commit node_modules, .next, .env.local.
## Xác thực nhân viên

Làm theo [hướng dẫn Phase 3](docs/15_DEPLOYMENT_GUIDE.md#phase-3--supabase-auth-và-admin-đầu-tiên) để áp dụng migration trên Supabase dev, cấu hình `.env.local` và tạo ADMIN đầu tiên. `/admin` dành cho nhân viên hoạt động. Danh sách tại `/admin/employees` dành cho ADMIN.

## Thực đơn, bàn và QR

Nhân viên `ADMIN` và `MANAGER` đang hoạt động có thể quản lý tại `/admin/categories`, `/admin/products`, `/admin/toppings`, `/admin/tables` và `/admin/qr`. Khách vào `/menu` để xem món, tìm tên không dấu, xem kích cỡ và món thêm. Khi quét đúng mã, thực đơn hiển thị mã bàn của phiên.

Đặt `NEXT_PUBLIC_APP_URL` theo địa chỉ khách truy cập được, ví dụ IPv4 mạng nội bộ khi chạy dev trên Windows hoặc HTTPS của Vercel. Áp dụng các migration Phase 5 vào dự án Supabase dev theo quy trình kiểm tra, gồm migration quyền ADMIN `20261201090500_phase5_admin_management.sql`. Xem [cấu hình LAN và Vercel](docs/15_DEPLOYMENT_GUIDE.md#phase-5--supabase-qr-trên-lan-và-vercel) và [cách phát hành, in và đổi thẻ QR](docs/09_QR_ORDERING_SYSTEM.md).

## Đặt món tại bàn

Sau khi quét QR hợp lệ, khách thêm món vào giỏ, kiểm tra giá và tồn rồi xác nhận. PostgreSQL ghi đơn `PENDING`, lưu giá và định lượng, đồng thời giữ nguyên liệu. Trang theo dõi hiển thị mã đơn và **Chưa thanh toán**. Giỏ trên trình duyệt gắn với phiên bàn đã xác minh.

Để chạy Phase 6 với Supabase dev, cần migration `20261201090600_phase6_customer_orders.sql`, `SUPABASE_SECRET_KEY` chỉ ở máy chủ và job giải phóng đơn bỏ dở. [Cấu hình và kiểm tra Phase 6](docs/15_DEPLOYMENT_GUIDE.md#phase-6--đặt-món-qr-và-thu-hồi-giữ-tồn)

## Xử lý đơn của nhân viên

`/admin/orders` tải đơn đã lưu từ Supabase và làm mới khi nhận tín hiệu Realtime. ADMIN, MANAGER và STAFF có thể tiếp nhận hoặc hủy đơn đủ điều kiện. CASHIER được xem. Đơn QR đã tiếp nhận và còn chưa thanh toán vẫn theo hạn giữ ban đầu. [Triển khai và kiểm tra Phase 7](docs/15_DEPLOYMENT_GUIDE.md#phase-7--bảng-đơn-và-realtime)

## Thanh toán và hóa đơn nội bộ

Khách dùng trang theo dõi đơn để thử QR mô phỏng hoặc báo trả tiền mặt. Thu ngân xác nhận sau khi nhận tiền. Chứng từ thanh toán hiển thị riêng với hóa đơn nội bộ. Xem [luồng Phase 8](docs/10_PAYMENT_SYSTEM.md#luồng-phase-8) và [hướng dẫn nghiệm thu](docs/15_DEPLOYMENT_GUIDE.md#phase-8--nghiệm-thu-thanh-toán-và-hóa-đơn-nội-bộ).
