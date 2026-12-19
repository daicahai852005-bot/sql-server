# 15. Cài đặt và triển khai
## Phase 1 trên Windows
Cài VS Code, Git, Node.js LTS tương thích Next.js 16 (handoff nêu tối thiểu 20.9; kiểm tra docs), mở PowerShell trong thư mục đã giải nén.
```powershell
node -v
npm -v
git --version
npm ci
npm run lint
npm run typecheck
npm run build
npm run dev
```
Mở http://localhost:3000. Nếu chưa có lockfile dùng npm install một lần và commit lockfile. Không cần Supabase account/credentials để chạy scaffold.
## Phase 2 — Supabase cloud dev
1. Giải nén bản phase 2 vào thư mục riêng, mở terminal tại thư mục có package.json. npm ci; npm run test:db. Không cần Docker để chạy test PGlite.
2. Tạo project mới tại https://supabase.com/dashboard (chỉ dữ liệu demo), lưu mật khẩu DB riêng. Lấy project reference từ URL dashboard.
3. Chạy:
```powershell
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push --dry-run
npx supabase db push --include-seed
npx supabase migration list
```
Không chạy reset trên cloud. Dùng CLI để giữ migration history; không copy migration vào SQL Editor trước khi push. Chỉ push khi dry-run đúng project dev và hai migration dự kiến.
4. Mở SQL Editor, chạy nội dung supabase/verify_phase2.sql (chỉ SELECT); mong đợi 28 bảng dự án bật RLS, 10 bàn, 4 món, 5 nguyên liệu, tồn mở đầu 560.000đ và giá vốn 2 cà phê sữa 22.000đ. Chưa có đơn hàng, nhân viên Auth, hoặc doanh thu.
5. Sao chép .env.example thành .env.local, điền Project URL và publishable key từ Connect/API settings. Không sử dụng secret/service-role ở client; không gửi mật khẩu/token cho ChatGPT. Phase 3 mới kết nối Auth và app.
6. Ghi kết quả thực tế vào PROGRESS.md.
Nguồn: https://supabase.com/docs/guides/deployment/database-migrations và https://supabase.com/docs/reference/cli/supabase-db-push .
GitHub repo riêng, 4 thành viên branch/PR, commit nhỏ, review migration.

## Phase 3 — Supabase Auth và ADMIN đầu tiên

1. Chọn đúng dự án Supabase dev và kiểm tra hai migration Phase 2 đã áp dụng. Chạy `npx supabase migration list` và đối chiếu dữ liệu bằng `supabase/verify_phase2.sql` nếu môi trường đã có seed demo.
2. Chạy `npx supabase db push --dry-run`. Khi danh sách đúng phiên bản `20261201090200_employee_rbac.sql`, chạy `npx supabase db push`, rồi kiểm tra lại `migration list`. Với Phase 3 trên một DB đã có dữ liệu, lưu trạng thái bằng migration history và bỏ cờ `--include-seed`.
3. Trong Dashboard của dự án, giữ Email Auth và xác nhận email, tắt tự đăng ký và đăng nhập ẩn danh. Xác minh Site URL trỏ tới đúng môi trường. Cấu hình trong `supabase/config.jsonc` chỉ áp dụng cho môi trường local.
4. Vào **Authentication → Users** và tạo user cho người quản trị đã xác minh quyền sở hữu địa chỉ email. Dùng mật khẩu mạnh, riêng biệt. Chỉ chọn xác nhận email thủ công nếu người vận hành đã xác minh địa chỉ ngoài hệ thống. Lưu và bàn giao mật khẩu qua trình quản lý mật khẩu. Sao chép UID của user này từ Dashboard.
5. Với quyền quản trị DB của dự án, mở `supabase/bootstrap_first_admin.sql` trong SQL Editor. Thay UUID giữ chỗ bằng UID vừa xác minh. Thay tên hiển thị nếu cần, rồi chạy một lần. Script tạo hồ sơ ADMIN hoạt động, xác nhận user có email đã xác minh và dừng nếu đã tồn tại hồ sơ ADMIN. Nếu một ADMIN đã tồn tại, người vận hành kiểm tra tài khoản đó trước khi cấp thêm quyền.
6. Sao chép `.env.example` thành `.env.local`. Điền URL dự án và publishable key. Chạy `npm run dev`, mở `/login` và đăng nhập. Trên môi trường production, dùng HTTPS để trình duyệt gửi cookie Secure.
7. Kiểm tra `/admin/employees` với ADMIN, đăng xuất rồi xác minh `GET /api/auth/session` trả 401. Dùng một tài khoản STAFF demo để kiểm chứng cổng nhân viên mở được, trang danh sách báo thiếu quyền và `GET /api/admin/employees` trả 403. Khóa hồ sơ demo và xác minh phiên hiện tại mất quyền. Chỉ kiểm thử với dự án dev.

Với các tài khoản tiếp theo, người vận hành tạo tài khoản Auth đã xác nhận email rồi tạo `public.profiles` theo UID, tên, vai trò và `active` đã được phê duyệt. Đổi vai trò hoặc khóa tài khoản bằng cách cập nhật đúng hồ sơ qua quyền quản trị DB. Giữ lại hồ sơ để bảo toàn liên kết với chứng từ.

Kiểm thử cục bộ dùng `npm run test:db` cho PostgreSQL nhúng và `npm run build` rồi `npm run test:auth` cho Playwright với Auth/Data API giả lập. Cài Chromium bằng `npx playwright install chromium` hoặc đặt biến `PLAYWRIGHT_CHANNEL=chrome` để dùng Chrome đã cài. Trên PowerShell của Windows có thể dùng `npm.cmd`, `npx.cmd` và đặt biến bằng `$env:PLAYWRIGHT_CHANNEL = "chrome"`.

Nguồn tham khảo [cấu hình Supabase Auth](https://supabase.com/docs/guides/auth/general-configuration), [quản lý user](https://supabase.com/docs/guides/auth/users) và [Supabase Auth cho Next.js SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client?framework=nextjs&package-manager=npm&queryGroups=framework&queryGroups=package-manager).

## Phase 5 — Supabase, QR trên LAN và Vercel

1. Trên dự án Supabase dev, kiểm tra bằng `npx supabase migration list` và `npx supabase db push --dry-run`. Các migration Phase 5 theo thứ tự là `20261201090300_menu_tables_qr.sql`, `20261201090400_menu_image_storage.sql` và `20261201090500_phase5_admin_management.sql`. Nếu dự án đã chạy bản Phase 5 ban đầu, chỉ migration cuối còn chờ. Khi người vận hành xác nhận đúng dự án và danh sách, dùng `npx supabase db push` rồi xem lại lịch sử. Không thêm cờ seed khi nâng cấp dữ liệu sẵn có. Kiểm tra bucket `menu-images` chỉ chứa ảnh món công khai.
2. Để thử trên LAN Windows, chạy `ipconfig` và xem dòng **IPv4 Address** của adapter Wi-Fi hoặc Ethernet đang dùng. Điện thoại cần cùng mạng riêng. Thêm vào `.env.local` địa chỉ của máy chạy ứng dụng, ví dụ:

   ```dotenv
   NEXT_PUBLIC_APP_URL=http://192.168.1.10:3000
   ```

3. Chạy máy chủ dev từ thư mục dự án:

   ```powershell
   npm.cmd run dev -- --hostname 0.0.0.0 --port 3000
   ```

   Chỉ cho phép cổng 3000 trên hồ sơ mạng **Private** trong Windows Firewall nếu cần. Không bật chuyển tiếp cổng router hoặc public tunnel. Trên máy chạy dev, mở `http://192.168.1.10:3000/login`, đăng nhập bằng `ADMIN` hoặc `MANAGER`, phát hành thẻ QR và quét từ điện thoại. Nếu thiết bị không tới được trang, kiểm tra IPv4 hiện tại, firewall và chế độ cách ly thiết bị của bộ phát Wi-Fi. Khi IPv4 thay đổi, cập nhật biến môi trường, khởi động lại dev và đổi mã đã phát.
4. Trên Vercel, đặt `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` và `NEXT_PUBLIC_APP_URL` cho từng môi trường, rồi build lại. Origin QR phải là HTTPS khách truy cập được, kể cả khi chưa đăng nhập Vercel, chẳng hạn `https://coffee-management-system.vercel.app`. Chỉ nhập origin, có thể kèm cổng phù hợp. Trường này từ chối localhost, địa chỉ loopback, đường dẫn, query và thông tin đăng nhập. HTTP với IPv4 nội bộ chỉ dùng với `next dev`.
5. Kiểm tra trên Supabase dev sau khi áp dụng. Xác nhận cả ADMIN và MANAGER thấy các mục Phase 5 và có thể sửa danh mục, tải ảnh món và sửa bàn. Kiểm tra STAFF bị từ chối khi mở trực tiếp trang quản lý. Dùng hai thiết bị xem menu cùng một QR, đổi mã để thử thẻ cũ, thử phiên hết hạn, và xác nhận cookie Secure trên HTTPS. Ghi kết quả trong PROGRESS. Xem [quy trình in và thay thẻ](09_QR_ORDERING_SYSTEM.md).

Kiểm thử tự động cục bộ dùng PGlite và trình duyệt với điểm kết nối Supabase mô phỏng. Chạy `npm run build` rồi `npm run test:e2e -- phase5.spec.ts` để chạy riêng Phase 5.

### Gắn ảnh có sẵn cho các món Phase 5

1. Chọn đúng dự án Supabase và chạy [truy vấn kiểm tra thực đơn](../supabase/verify_phase5_menu.sql) trong SQL Editor. Truy vấn liệt kê trạng thái món, danh mục, công thức và ảnh, kể cả với món đang ẩn.
2. Sau khi được phép cập nhật dữ liệu dự án, chạy [script gắn ảnh](../supabase/backfill_phase5_menu_images.sql). Script chỉ điền `products.image_url` đang `NULL` cho bốn cặp tên danh mục và tên món khớp dữ liệu mẫu. Kết quả trả về các bản ghi vừa cập nhật. Món đã đổi tên hoặc chuyển danh mục có thể được gắn ảnh thủ công từ **Đồ uống → Sửa → Chọn ảnh**, bằng tài khoản ADMIN hoặc MANAGER hoạt động.
3. Chạy lại truy vấn kiểm tra và tải lại `/menu` trên desktop và điện thoại. Script có thể chạy lại an toàn. Ảnh đã có, trạng thái kích hoạt, công thức, giá và dữ liệu chứng từ giữ nguyên. Để phục vụ một món đang tắt, cần có công thức hợp lệ trước khi bật món.

## Phase 6 — Đặt món QR và thu hồi giữ tồn

1. Đối chiếu lịch sử migration và chạy `npx supabase db push --dry-run` trên Supabase dev đã liên kết đúng dự án. Khi được phép, áp dụng `20261201090600_phase6_customer_orders.sql` qua CLI. Dùng dữ liệu hiện có và bỏ cờ seed. Kiểm tra món và công thức bằng [truy vấn chỉ đọc](../supabase/verify_phase5_menu.sql).
2. Đặt `SUPABASE_SECRET_KEY` vào `.env.local` trên máy chủ hoặc biến môi trường server trên Vercel. Dùng credential Supabase có quyền `service_role`, giữ nguyên publishable key cho thực đơn và Auth nhân viên. Khởi động lại ứng dụng sau khi cập nhật biến.
3. Trước khi mở đặt món, chạy [script lập lịch thu hồi](../supabase/schedule_phase6_expiration.sql) với quyền quản trị DB. Tên job cố định cho phép chạy lại. Kiểm tra job hoạt động mỗi phút và lần chạy gần đây thành công trong **Integrations → Cron → Jobs**. Trên PostgreSQL không có Cron, cấu hình scheduler gọi `select public.phase6_release_expired(100)` mỗi phút bằng quyền backend. [Supabase Cron](https://supabase.com/docs/guides/cron/quickstart)
4. Tạo phiên bàn trên Supabase dev. Với LAN Windows dùng IP riêng và cách chạy `next dev` của Phase 5. Quét QR từ điện thoại, thêm món có công thức và tồn, rồi kiểm tra giỏ, giá xác nhận, mã đơn và nhãn **Chưa thanh toán**. Quét QR bàn khác và kiểm tra link đơn cũ bị từ chối.
5. Đối chiếu đơn test, snapshot, `reservations` và số `ingredients.reserved`. Kiểm tra `on_hand` giữ nguyên, các bảng thanh toán, hóa đơn và kế toán không có bản ghi do thao tác đặt đơn. Chờ hết hạn để xác nhận job lưu audit, chuyển đơn bỏ dở sang `CANCELLED` và trả phần giữ.

Mức đường và đá ngoài mặc định cần định lượng thay thế đã được duyệt trong bảng riêng `coffee_private.recipe_customizations` theo đúng phiên bản công thức. Luồng kiểm chứng sử dụng sản phẩm và công thức đã có trong môi trường dev. Dữ liệu cấu hình riêng của bộ test chỉ nằm trong cơ sở dữ liệu kiểm thử.

### Kiểm tra Safari qua HTTP trong mạng LAN

Đặt `NEXT_PUBLIC_APP_URL` thành origin mà iPhone mở từ mã QR, ví dụ `http://192.168.0.102:3000`. Next.js Dev dùng đúng IPv4 riêng này cho JavaScript và kết nối cập nhật nóng (HMR). Sau khi đặt khóa máy chủ `SUPABASE_SECRET_KEY` trong `.env.local`, khởi động lại bằng `npm.cmd run dev -- --hostname 0.0.0.0 --port 3000`. Quét mã còn hiệu lực, chạm ảnh món, thêm ghi chú rồi mở giỏ. Đối chiếu mã bàn ở giỏ, bước xác nhận và trang theo dõi đơn. Việc bấm xác nhận trên môi trường thật sẽ ghi đơn và giữ nguyên liệu.

Nếu nhìn thấy mã bàn cùng thông báo gián đoạn, máy chủ có thể vẫn đọc được phiên QR công khai. Kiểm tra khóa máy chủ và RPC `phase6_session`, sau đó bấm **Thử lại kết nối**. Nếu nhận thông báo phiên hết hiệu lực, quét mã hiện hành tại bàn.

Bộ Playwright riêng dùng `next dev` ở cổng 3114, dịch vụ Supabase mô phỏng ở cổng 54391 và dữ liệu cục bộ. Chạy trên mạng thử nghiệm tin cậy, sau khi dừng tiến trình `next dev` khác của cùng thư mục và hoàn tất production build nếu đang chạy. Ví dụ PowerShell cho máy có Chrome và IPv4 trên:

```powershell
npx.cmd playwright install webkit
$env:PLAYWRIGHT_CHANNEL='chrome'
$env:PLAYWRIGHT_LAN_HOST='192.168.0.102'
npx.cmd playwright test --config playwright.lan.config.ts
```

### Dữ liệu minh họa tùy chỉnh Phase 6.1

1. Trên cơ sở dữ liệu phát triển riêng, áp dụng migration `20261201090700_phase61_recipe_choices.sql` và chuẩn bị bốn món gốc. Với cơ sở dữ liệu cục bộ trống, dùng `supabase/seed.sql` và script gắn ảnh Phase 5.
2. Chạy [script tùy chỉnh](../supabase/seed_phase61_customization.sql) bằng quyền quản trị DB. Script có thể chạy lại. Mô tả chỉ điền vào trường trống. Kích cỡ và topping mới dùng các mức phụ thu đã định. Nếu kích cỡ hoặc topping cùng tên đã tồn tại thì đối chiếu giá và công thức hiện có trước khi dùng. Chỉnh sửa các khác biệt qua quy trình quản lý dữ liệu của dự án.
3. Nguyên liệu mới bắt đầu ở mức 0. Khi có nhà cung cấp mẫu `DEMO-NCC` và đủ tồn cho năm nguyên liệu gốc, dùng [script nhập kho mẫu](../supabase/stock_phase61_customization.sql) để ghi một phiếu nhập chưa thanh toán cho 11 nguyên liệu mới. Đối chiếu tồn khả dụng và công thức của từng kích cỡ và topping trước khi công bố món nếu đang ẩn. Với món đã công bố, có thể chạy script tùy chỉnh và script nhập kho trong cùng giao dịch để khách chỉ thấy cấu hình mới sau khi nhập tồn hoàn tất. [Định lượng và đơn giá minh họa](11_INVENTORY_MANAGEMENT.md#công-thức-minh-họa-phase-61)

Supabase từ xa cần được người vận hành cho phép trước khi áp dụng migration hoặc dữ liệu mẫu. Sau khi chuẩn bị dữ liệu, dùng quy trình Safari qua LAN ở trên để đối chiếu lựa chọn và tổng tiền từ menu đến trang theo dõi.

## Phase 7 — Bảng đơn và Realtime

1. Xác nhận ref dự án dev và xin phép riêng cho Phase 7 trước khi ghi. Chạy `npx supabase db push --remote --dry-run` và đối chiếu chỉ có migration `20261201090800_phase7_order_workflow.sql` trước khi push, bỏ cờ seed.
2. Kiểm tra bảng `public.order_feed` thuộc publication `supabase_realtime` với `pg_publication_tables`. Trên stack tự quản lý chưa có publication, tạo publication Realtime dành cho bảng này theo cấu hình máy chủ. Đối chiếu job `phase6_release_expired` hiện có và lịch chạy hàng phút. Hàm cũ được thay thân hàm, job tiếp tục gọi cùng tên.
3. Sau khi được phép tạo giao dịch kiểm thử, mở phiên bàn demo, tạo đơn QR bằng điện thoại và mở bảng đơn bằng tài khoản nhân viên. Kiểm tra nhận tín hiệu, tiếp nhận, đồng bộ trang khách, thử mất mạng rồi kết nối lại và hủy có lý do. Thử các vai trò xem, quyền từ chối pha chế và việc bàn còn đơn bị chặn đóng QR.
4. Đối chiếu lịch sử trạng thái, `reserved`, `on_hand` và chứng từ. Pha chế, xuất kho, thanh toán và ghi sổ sẽ nối ở các giai đoạn tương ứng. [Tài liệu cấu hình Supabase Realtime](https://supabase.com/docs/guides/realtime/subscribing-to-database-changes)

## Phase 8 — Nghiệm thu thanh toán và hóa đơn nội bộ

1. Xác nhận đúng ref Supabase dev, kiểm tra backup và lịch sử Phase 7. Sau khi có quyền riêng cho Phase 8, xem kế hoạch migration bằng `npx supabase db push --remote --dry-run`. Áp dụng `20261201090900_phase8_payments.sql` trước khi đưa giao diện mới vào sử dụng. Giữ dữ liệu cũ và bỏ cờ seed. Đối chiếu các khoản thu lịch sử đang chờ trước khi nghiệm thu.
2. Giữ job `hien-phase6-release-expired-orders` chạy mỗi phút và `order_feed` trong publication Realtime. Bản này dùng lại tên hàm, lịch hiện tại và chính sách feed. Xác nhận job chạy thành công sau migration.
3. Xin quyền riêng để ghi giao dịch test. Trên bàn demo, dùng iPhone Safari gửi đơn, thử QR thất bại rồi thành công, kiểm tra chứng từ và cập nhật bảng nhân viên. Trên đơn khác, chọn tiền mặt và dùng CASHIER xác nhận theo kịch bản đã duyệt. Dùng ADMIN hoặc MANAGER thử hoàn kèm hủy. Kiểm tra STAFF và vai trò ngoài phạm vi bị từ chối ghi tiền.
4. Đối chiếu hạn 15 phút với lịch Cron, `reserved`, `on_hand`, phiếu thu/chi và audit. Kiểm tra cờ `simulated` khi đối soát. Kiểm tra thanh toán xác nhận vẫn có 0 hóa đơn, 0 xuất kho, doanh thu và COGS. Hóa đơn nội bộ được thử bằng fixture đơn hoàn thành hợp lệ trên DB cô lập cho đến khi có quy trình hoàn thành vận hành.

## Phase 9 — Kho và xuất pha chế

1. Xác nhận môi trường demo là `coffee-management-system`, ref `sismpvfeaobawthbihoz`, cơ sở dữ liệu chính. Đối chiếu URL Supabase của app với ref, metadata link CLI và quyền truy cập backup. Kiểm tra lịch sử migration và danh sách dự kiến bằng `npx supabase migration list --linked` và `npx supabase db push --linked --dry-run`. Dự kiến chỉ áp dụng `20261201091000_phase9_inventory.sql` sau migration thanh toán `20261201090900`. Nếu xuất hiện migration ngoài phạm vi hoặc dự án khác, dừng để đối chiếu.
2. Ghi mốc bằng truy vấn chỉ đọc cho phiếu `DEMO61-RESTOCK`, số dòng nhập, tổng tiền và phiếu chi liên kết. Đối chiếu `on_hand`, `reserved`, tổng movement và tổng giữ `HELD` theo nguyên liệu. Ghi lại chênh lệch sẵn có để phân biệt với thay đổi triển khai.
3. Khi đã được phê duyệt riêng cho Phase 9, áp dụng bằng `npx supabase db push --linked` rồi kiểm lịch sử migration. Phát hành bản Next.js tương ứng sau khi RPC kho sẵn sàng. Giữ dữ liệu cũ, bỏ cờ seed và giữ lịch Cron đang chạy. Kiểm tra lại phiếu mẫu và tồn trước/sau migration.
4. Sau khi có phê duyệt riêng cho dữ liệu nghiệm thu, dùng bàn và chứng từ demo mới. Thử một phiếu nhập nháp có quy đổi đơn vị rồi ghi sổ và gửi lại. Kiểm tra duy nhất một movement mỗi dòng và giá bình quân, không phát sinh chi NCC. Thử kiểm kê dưới lượng giữ bị chặn rồi ghi một điều chỉnh hợp lệ có lý do. Đặt đơn QR riêng, kiểm tra bị từ chối pha chế khi chưa trả, trả QR trong chế độ thử, tiếp nhận và pha chế. Đối chiếu đúng số dòng `CONSUMED`, movement `OUT`, giá đã chốt và số dư. Hoàn trước pha chế dùng một đơn thử khác nếu cần kiểm trên Cloud.
5. Xác nhận đơn đã pha chế vẫn chặn hoàn thành và hủy sau pha chế. Chứng từ thử nghiệm đã ghi được giữ để đối chiếu. Báo cáo tách bằng chứng Cloud, dữ liệu cô lập và giả lập. Kiểm tra các vai trò thật khi có tài khoản được cấp. [Ma trận phân quyền](12_SECURITY_REQUIREMENTS.md#quyền-kho-phase-9)

## Phase 10 — Kế toán và đối soát

1. Đối chiếu Supabase CLI, URL ứng dụng và DB `postgres` của dự án demo `coffee-management-system` (`sismpvfeaobawthbihoz`). Kiểm tra trước bằng `npx supabase migration list --linked` và `npx supabase db push --linked --dry-run`. Với mốc Phase 9, danh sách dự kiến chỉ có `20261201091100_phase10_accounting.sql`. Sau khi có quyền migration riêng cho Phase 10 và đã xác minh bản sao lưu logic, áp dụng đúng migration rồi đối chiếu lại lịch sử. Bỏ cờ seed. Migration thêm RPC, chỉ mục và ràng buộc bất biến, giữ nguyên dữ liệu đã ghi.
2. Kiểm tra RPC kế toán và quyền thực thi chỉ đọc, rồi chạy bản ứng dụng Phase 10 trỏ đến đúng dự án demo. Giữ đồng bộ phiên bản ứng dụng và schema. Kiểm tra job hết hạn Phase 6 và publication `supabase_realtime` còn hoạt động. Dùng Chrome cho ADMIN và Safari iPhone để kiểm tra đơn QR mới sau khi được duyệt phép thử. Giữ đơn đối chứng Phase 9 `H-F67C6F2022` và `H-A5AD34EDAC` ở nguyên trạng.
3. Tạo một đơn demo mới tương đương B09. Xác nhận QR trong chế độ thử, pha chế và phục vụ. Đối chiếu 0 hóa đơn, 0 doanh thu và 0 COGS khi đơn còn `SERVED`. Chốt chi phí theo các movement đã lưu, xác nhận hoàn thành và gửi lại cùng yêu cầu. Kỳ vọng một hóa đơn, một `REVENUE`, một `COGS`, một audit hoàn thành, không thêm phiếu thu hay xuất kho. Doanh thu kỳ vọng 50.000 VND nếu giữ nguyên giá món. Số COGS Cloud lấy từ các dòng xuất thật của đơn mới. Bộ số 19.883 VND và 30.117 VND thuộc fixture địa phương nếu giá vốn Cloud đã thay đổi.
4. Trên đơn đó, hoàn thử trong giới hạn đã được duyệt và đối chiếu điều chỉnh, phiếu chi, tiền thu ròng, tồn và hóa đơn gốc. Dùng một đơn mô phỏng khác để xác minh hủy sau pha chế ghi hao tổn với tồn và lượng `CONSUMED` giữ nguyên. Khi cần thử phiếu chi NCC hoặc chi phí, dùng DB cô lập hoặc kịch bản Cloud được phê duyệt riêng, giữ phiếu `DEMO61-RESTOCK` chưa trả.
5. Đối chiếu tab **Mô phỏng**, dòng tiền **Thực tế**, CSV, múi giờ và chứng từ nguồn. Kiểm thử các vai trò MANAGER, STAFF, CASHIER, ACCOUNTANT và WAREHOUSE riêng khi đã cấp tài khoản demo. Ghi rõ Cloud role verification **BLOCKED** trong khi thiếu tài khoản. Không đánh dấu nghiệm thu Cloud chỉ từ kết quả Playwright hoặc PostgreSQL cục bộ.

## Phase 12 — Kiểm tra trước khi phát hành

### Đích đề xuất để phê duyệt

| Mục | Cấu hình |
|---|---|
| Nguồn Git | Kho cục bộ `Coffee-Management-System`, nhánh `main`, mốc đã kiểm thử `6ce1544`. Workspace chưa có Git remote. Đề xuất kho GitHub riêng tư `<owner>/coffee-management-system`. Cần xác nhận owner và URL chính xác. |
| Vercel | Project đề xuất `coffee-management-system`, production branch `main`. Cần xác nhận team hoặc project được phép dùng. Workspace chưa có liên kết Vercel hoặc deployment đã được xác minh. |
| Build | Framework preset **Next.js**, Root Directory `.`, Node.js **24.x**, Install Command `npm ci`, Build Command `npm run build`, Output Directory theo mặc định của preset. |
| HTTPS | Tên miền dự kiến `https://coffee-management-system.vercel.app` nếu được cấp cho đúng project. Xác nhận tên miền chính thức trước khi đặt biến môi trường và phát hành QR. |
| Supabase | Dùng dự án demo hiện hữu `coffee-management-system` (`sismpvfeaobawthbihoz`), DB `postgres`. Lịch sử Cloud khớp 12 migration đến `20261201091100_phase10_accounting.sql`. Dùng schema, Cron, Realtime, Storage, tài khoản và dữ liệu đã có. |

Xác nhận kho GitHub, team Vercel và tên miền trước khi tạo project, kết nối Git, đẩy mã hoặc phát hành. Việc đẩy nhánh production đã liên kết có thể tự kích hoạt deployment. Chỉ đưa nội dung đã duyệt vào GitHub. Để riêng các thay đổi cục bộ, cấu hình máy, bản sao lưu và dữ liệu kiểm thử. [Triển khai từ Git](https://vercel.com/docs/git) · [Thiết lập Next.js](https://vercel.com/docs/frameworks/full-stack/nextjs) · [Phiên bản Node.js](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)

### Biến môi trường trên Vercel

| Tên | Giá trị hoặc nguồn |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://sismpvfeaobawthbihoz.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key của dự án demo trên Supabase Dashboard. |
| `NEXT_PUBLIC_APP_URL` | Origin HTTPS đã xác nhận của deployment khách truy cập, chỉ gồm giao thức và host. Mã QR dùng đường dẫn `/menu` trên origin này. |
| `SUPABASE_SECRET_KEY` | Secret key của dự án demo, nhập trực tiếp vào Vercel dưới dạng biến nhạy cảm. Chỉ route máy chủ được dùng cho RPC của phiên bàn, đặt món và thanh toán mô phỏng. |

Phạm vi đề xuất là **Production**. Nếu duyệt thêm Preview, giới hạn biến cho nhánh preview đã duyệt và điền origin HTTPS của preview tương ứng. Khách quét QR phải vào được host dùng để trình diễn mà không cần phiên Vercel hay nhân viên. Đổi biến rồi build và triển khai lại trước khi phát thẻ. Địa chỉ HTTP LAN trong `.env.local` dùng với `next dev` trong mạng riêng. [Biến môi trường Vercel](https://vercel.com/docs/environment-variables) · [Vòng đời thẻ QR](09_QR_ORDERING_SYSTEM.md)

### Kiểm tra sau khi được phép phát hành

1. Kiểm tra Deployment Details để xác nhận commit, nhánh, domain và ref Supabase. Chạy `npm run lint`, `npm run typecheck`, `npm run build` trước khi đẩy bản phát hành. Kiểm tra nhật ký theo mã lỗi và route. Giữ giá trị khóa, token, cookie và URL QR có token ngoài tài liệu, bundle công khai và nhật ký.
2. Mở `/menu` và gọi `GET /api/menu` trên host HTTPS bằng phiên Safari mới chưa đăng nhập. Thực đơn cần tải món demo. `GET /api/auth/session` phải trả 401 khi không có phiên nhân viên, còn `/admin/orders` chuyển sang đăng nhập. Kiểm tra giao diện và tài nguyên tĩnh không báo lỗi.
3. Nếu có QR HTTPS đã được cấp cho phiên demo còn hiệu lực, dùng iPhone quét và xác nhận đúng bàn trong thực đơn. Nếu cần mở phiên mới hoặc tạo một đơn diễn tập trên Cloud, xác nhận quyền ghi riêng trước khi thao tác. Cùng một đơn chỉ bấm **Xác nhận đặt món** một lần, ghi mã trả về và kiểm tra đơn đã lưu nếu mạng gián đoạn.
4. Chạy [kịch bản bảo vệ](16_ACADEMIC_REPORT.md#kịch-bản-bảo-vệ) trên cùng deployment bằng iPhone Safari và laptop. Đối chiếu theo mã đơn và chỉ đóng phiên QR dành riêng cho buổi thử nếu đã được duyệt và đơn đã kết thúc.
5. Ghi riêng kết quả Vercel HTTPS, Cloud qua LAN, iPhone thật và kiểm thử tự động trong `PROGRESS.md`. Giữ đơn đối chứng và chứng từ lịch sử để trình chiếu. Nếu có sai lệch, dừng thao tác ghi và đối chiếu bản phát hành, origin và ref Supabase.

Phạm vi Phase 12 dùng QR trong chế độ thử. Các migration đã khớp, nên bước phát hành ứng dụng chỉ đọc lịch sử migration. Quy trình nhập dữ liệu mẫu và bootstrap ADMIN dành cho môi trường mới.
## Tài liệu
https://nextjs.org/docs ; https://supabase.com/docs ; https://tailwindcss.com/docs ; https://ui.shadcn.com/docs ; https://playwright.dev/docs/intro ; https://developers.openai.com/codex/
