# 13. Kiểm thử
Mỗi phase lint, typecheck, build; test nghiệp vụ với DB test riêng, Playwright khách và quản lý từ hai browser context. Kết quả ghi Pass/Fail/Not run và evidence; không thử trên production.
| ID | Kịch bản | Mong đợi |
|---|---|---|
| T01 | QR hợp lệ/sai/hết hạn | đúng bàn/từ chối |
| T02 | 2 cà phê sữa 35k | tổng 70k server |
| T03 | đặt lại cùng key | một order, một reservation |
| T04 | hai khách tranh tồn | không âm, một giao dịch bị từ chối nếu thiếu |
| T05 | thanh toán fail/retry | fail không thu; thành công một phiếu |
| T06 | khách trả trước | 70k tiền thu, doanh thu 0 |
| T07 | chuyển PREPARING và COMPLETED | một lần xuất, invoice 70k, COGS 22k, lãi 48k |
| T08 | hủy trước pha chế | release, hoàn tiền, không COGS |
| T09 | hủy sau pha chế | xuất giữ nguyên, tổn thất 22k, không revenue |
| T10 | hoàn tiền sau hoàn thành | adjustment, không hồi kho tự động |
| T11 | đổi giá/recipe | invoice cũ không đổi |
| T12 | nhập hàng | tồn tăng, không chi phí bán hàng ngay |
| T13 | user sai quyền | 403/RLS deny |
| T14 | realtime hai thiết bị/reconnect | dữ liệu đúng, không trùng |
| T15 | báo cáo ngày, CSV | đối chiếu chứng từ và công thức |
| T16 | invalid qty/price/client table | từ chối hoặc tính lại server |
| T17 | phase 1 smoke | trang chủ 200, lint/type/build pass |
Kiểm tra mobile, desktop, bàn phím, empty/error; ghi ảnh/demo và thời gian đồng bộ thực tế phase 11.

## Điều kiện nghiệm thu Phase 6

- Playwright xác minh món mặc định và món tùy chỉnh, tăng giảm số lượng, chỉnh sửa, xóa, đổi bàn, đổi và hết hạn QR, báo giá mới, gửi lặp và xem đơn ở phiên đúng. Ghi ảnh trên desktop và mobile.
- PostgreSQL kiểm tra quyền RPC, dữ liệu sai, tồn thiếu, tính đúng giá và định lượng, rollback ở giữa giao dịch, idempotency, thu hồi giữ và bảo vệ đơn đang xử lý hoặc thanh toán. Đối chiếu `on_hand`, hóa đơn, doanh thu, phiếu thu và biến động xuất kho.
- Kiểm tra tranh tồn qua hai kết nối PostgreSQL độc lập khi môi trường phù hợp. PGlite một kết nối dùng cho kiểm thử chức năng. Supabase dev, Cron và điện thoại trên LAN cần lần xác minh riêng. [Kết quả thực tế](../PROGRESS.md#giai-đoạn-6--đặt-món-qr)

Chạy `npm run test:db:concurrency` với `PHASE6_TEST_PG_BIN` trỏ tới thư mục chứa `initdb` và `pg_ctl` của PostgreSQL cục bộ. Bộ test tự tạo cluster tạm ở loopback, chạy hai kết nối, quan sát khóa hàng và dọn cluster sau khi dừng. Chuẩn bị bộ cài PostgreSQL tương thích Supabase để tái lập phép kiểm tra này.
## Điều kiện nghiệm thu Phase 7

- Kiểm tra RPC, feed RLS, bộ lọc, snapshot, audit, pha chế chưa mở, giữ tồn, đơn có khoản thu và thay đổi phiên bàn. Kiểm tra hai kết nối PostgreSQL tranh tiếp nhận và hủy cùng đơn.

## Điều kiện nghiệm thu Phase 8

- `npm run test:db` kiểm tra quyền, phiên QR, QR thất bại và gửi lại, tiền mặt, phiếu thu chi, hoàn một phần, hủy kèm hoàn và rollback khi không thể ghi audit. Kiểm tra hóa đơn nội bộ với đơn hoàn thành và xuất đủ theo snapshot trên DB cô lập.
- `npm run test:db:concurrency` dùng hai kết nối PostgreSQL độc lập để kiểm tra gửi lặp và cả hai thứ tự tranh khóa giữa thanh toán và hết hạn. Áp dụng cách cấu hình `PHASE6_TEST_PG_BIN` ở trên.
- Sau production build, chạy `npm run test:e2e -- phase6.spec.ts phase7.spec.ts phase8.spec.ts`. Kiểm tra khách và nhân viên cập nhật trạng thái, gửi lại sau khi mất phản hồi, quyền thu ngân và từ chối phiên khác. Auth và thông báo Realtime dùng fixture, nghiệp vụ chạy SQL trên PGlite.
- Chạy bộ LAN qua IPv4 ngoài loopback với Chromium và WebKit để kiểm tra cookie, tương tác và QR trong chế độ thử. Nghiệm thu iPhone vật lý, tài khoản thật và Supabase Realtime Cloud theo hướng dẫn triển khai khi được phép.
- Playwright chạy trên bản production với SQL thật trong PGlite, Auth/HTTP và WebSocket Realtime giả lập. Kiểm tra hai trình duyệt khách và nhân viên, lặp sự kiện, tải lại sau reconnect, thay JWT và đóng socket khi đăng xuất. Chụp bảng đơn desktop, chi tiết tablet và theo dõi mobile.
- Chạy đủ bộ production để đối chiếu lại Auth. Chạy Chromium và WebKit trên IP LAN. Kiểm chứng Realtime trên Supabase thật chỉ làm sau khi có quyền triển khai Phase 7.

## Điều kiện nghiệm thu Phase 9

- `npm run test:db` chạy ca kho trên PGlite, gồm quyền đọc và ghi, bảo toàn phiếu mẫu chưa thanh toán, quy đổi kg/lít, làm tròn VND, giá bình quân, audit và rollback. Thử điều chỉnh thấp hơn lượng giữ, yêu cầu kiểm kê lặp, điều chỉnh liên kết và đối chiếu sổ. Công thức thay phiên bản còn snapshot đơn giữ nguyên.
- `npm run test:db:concurrency` dùng các kết nối PostgreSQL độc lập trên loopback. Giữ giao dịch đầu, quan sát kết nối thứ hai đang chờ khóa rồi kiểm tra đúng một lần ghi sổ hoặc xuất. Chạy chung các ca giữ tồn, chuyển trạng thái, thanh toán và Cron trước đó.
- `npm run test:e2e -- phase9.spec.ts phase7.spec.ts phase8.spec.ts` chạy Next.js production và PostgreSQL nhúng. Kiểm tra giao diện kho mobile/desktop, vai trò, phiếu nháp/ghi sổ, đối chiếu kho, QR chưa trả bị chặn pha chế và thao tác xuất sau khi trả. Auth và tín hiệu Realtime trong các fixture được giả lập.
- Kiểm tra trên Cloud sau khi có phê duyệt Phase 9. Ghi rõ vai trò, mã phiếu hoặc đơn thử, số lượng chênh trước/sau, giá snapshot và chứng từ kế toán phát sinh nếu có. [Quy trình triển khai](15_DEPLOYMENT_GUIDE.md#phase-9--kho-và-xuất-pha-chế)

## Điều kiện nghiệm thu Phase 10

- Fixture cô lập tương đương B09 lưu một Cà phê sữa L và một Thạch cà phê, tổng 50.000 VND. Trước hoàn thành có một phiếu thu, tám dòng xuất trị giá 19.883 VND và 0 hóa đơn, doanh thu hoặc COGS. Hoàn thành phát hành đúng một hóa đơn, ghi doanh thu 50.000 VND, giá vốn 19.883 VND và lãi gộp 30.117 VND dù giá bình quân đã thay đổi. Hai kết nối PostgreSQL kiểm tra chờ khóa và gửi lại. Chèn lỗi audit trong fixture để kiểm tra rollback.
- Kiểm thử hoàn sau hoàn thành có điều chỉnh và giữ giá gốc, hoàn trước pha chế trả giữ và hủy sau pha chế ghi hao tổn. Đối chiếu tiền mô phỏng tách tiền thực tế, chi phí tách khỏi ngày trả tiền, chi trả nhà cung cấp tách khỏi thanh toán khách, và các dòng ngay trước hoặc đúng mốc 00:00 giờ Việt Nam.
- Kiểm thử quyền trang, API, RPC, CSV và thử trình duyệt trên màn hình hẹp. Chạy `npm run test:db`, `npm run test:db:concurrency` và `npm run test:e2e -- phase10.spec.ts` sau production build. Ghi kết quả cục bộ và lịch nghiệm thu Cloud trong PROGRESS.

## Điều kiện nghiệm thu Phase 11

- Đối chiếu từng khoản thu, hoàn và sự kiện kế toán với chứng từ của đúng mã đơn, đúng ngày Việt Nam và đúng phạm vi mô phỏng hoặc thực tế. Ghi riêng xác nhận thao tác của người dùng và kết quả truy vấn Cloud chỉ đọc. Ca thiếu chứng từ nguồn được giữ ở trạng thái chưa xác minh.
- Chạy `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test:db`, `npm run test:db:concurrency` và `npm run test:e2e`. Dùng cấu hình Supabase fixture trên loopback khi build để kiểm tra khóa máy chủ thử nghiệm vắng mặt trong các bundle công khai. Bộ kiểm tra Auth và QR xác minh cookie production và xử lý khi phiên không hợp lệ.
- Chạy `npx playwright test --config playwright.lan.config.ts` trên IPv4 mạng riêng của máy chạy kiểm thử. Đặt `PLAYWRIGHT_LAN_PORT` nếu cần chọn cổng chưa dùng. Mặc định là 3114. Dùng bản sao cục bộ của repo nếu máy chủ dev đang giữ thư mục build hiện tại. Đối chiếu cả Chromium và WebKit. WebKit với bản production cần HTTPS để trình duyệt chấp nhận cookie Secure.
- Phân biệt các vai trò chạy được trong fixture với tài khoản Cloud thực tế, và tách mô phỏng màn hình điện thoại khỏi iPhone Safari vật lý. Dùng dữ liệu cô lập cho các ca ghi mới, gồm tranh tồn, gửi lặp, hoàn tiền và hết hạn đơn.
