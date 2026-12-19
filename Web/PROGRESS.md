# Tiến độ dự án
Cập nhật: 02/12/2026.
## Giai đoạn 1 — ĐẠT
- [x] Bộ 20 file Markdown (4 root, 16 docs), handoff nguyên bản trong references.
- [x] Next.js 16.4.6 App Router, TypeScript strict, Tailwind 4.3.3; package-lock.json.
- [x] Git cục bộ, cấu trúc src/app, components, features, lib, types; supabase/migrations; tests/e2e; env.example.
- [x] Trang nền tảng tiếng Việt, palette theo handoff; không giả lập chức năng chưa triển khai.
| Kiểm tra thực tế | Kết quả |
|---|---|
| Node v24.22.3, npm 11.19.1 | Cài dependencies thành công |
| npm run lint | PASS, exit 0 |
| npm run typecheck | PASS, exit 0 |
| npm run build | PASS, route / static |
| npm run start + HTTP GET / | PASS, HTTP 200, nội dung đúng |
Cảnh báo npm về http-proxy và eslint deprecated trong môi trường tạo dự án, không làm thất bại kiểm tra. Chưa kiểm thử UI bằng Playwright (phase 11); chưa kết nối DB/Auth/Realtime. Git local được commit, ZIP không mang .git; khởi tạo Git lại hoặc dùng repo nhóm trên máy người dùng.
## Giai đoạn 2 — Mã nguồn và kiểm thử cục bộ đạt; cloud chưa xác minh
- [x] Hai migration SQL, 28 bảng PostgreSQL với khóa chính/ngoại, check, index, unique và trigger kiểm soát chứng từ.
- [x] Seed lặp an toàn: 10 bàn, 4 món (chỉ cà phê sữa có định lượng và được bật), 5 nguyên liệu, NCC và phiếu nhập mẫu 560.000đ.
- [x] RLS bật và deny mặc định: anon/authenticated chưa được cấp quyền; phase 3 mới xây policy theo vai trò.
- [x] npm run test:db: PASS 24 checks bằng PGlite (PostgreSQL nhúng, giả lập auth.users và role Supabase).
- [x] npm run lint, npm run typecheck, npm run build: PASS, exit 0.
- [x] Supabase CLI init tạo config.jsonc và script verify_phase2.sql (chỉ đọc).
- [ ] Xác minh lịch sử migration và đối chiếu `verify_phase2.sql` trên Supabase dev. Thư mục làm việc có metadata link CLI, kết quả trên cloud chưa được kiểm chứng trong lượt này.
- [ ] Kiểm chứng trên Supabase thực, cạnh tranh nhiều kết nối và policy theo role ở các phase liên quan. Không tuyên bố hoàn tất cloud.
Các transaction nghiệp vụ đặt đơn giữ tồn, xuất kho, thu/hoàn tiền, hóa đơn và ghi sổ tự động sẽ được triển khai theo phase 6–10; hiện có schema và guardrails, không có API thực.
## Giai đoạn 3 — Đã triển khai và kiểm thử cục bộ

- [x] Đăng nhập email/mật khẩu, đăng xuất phiên hiện tại, cookie nhân viên `HttpOnly`/`SameSite=Lax` và `Secure` trong production. Proxy làm mới phiên. Trang và API bảo vệ xác minh danh tính tại Supabase Auth và kiểm tra hồ sơ hoạt động trên server.
- [x] Sáu vai trò dùng bảng `profiles`. `/admin` yêu cầu nhân viên hoạt động. `/admin/employees` và API danh sách yêu cầu ADMIN. Trang chủ truy cập công khai.
- [x] Migration `20261201090200_employee_rbac.sql` cấp quyền đọc tối thiểu trên 28 bảng theo vai trò, chặn mutation qua Data API và audit thay đổi quyền. Đối chiếu SHA-256 cho thấy hai migration Phase 2 giữ nguyên.
- [x] Script `supabase/bootstrap_first_admin.sql` và hướng dẫn tạo ADMIN đầu tiên trong `docs/15_DEPLOYMENT_GUIDE.md`.

| Kiểm tra ngày 01/12/2026 | Kết quả |
|---|---|
| `npm.cmd run lint` | PASS, exit 0 |
| `npm.cmd run typecheck` | PASS, exit 0 |
| `npm.cmd run build` | PASS, exit 0, Next.js 16.4.6 production |
| `npm.cmd run test:db` | PASS, exit 0, 24 kiểm tra hồi quy Phase 2 và 11 kịch bản Phase 3 bằng PGlite |
| `$env:PLAYWRIGHT_CHANNEL='chrome'; npm.cmd run test:auth` | PASS, exit 0, 10 kịch bản Playwright trên bản production với Auth/Data API giả lập |
| Supabase thật | Chưa chạy. Docker daemon local chưa sẵn sàng và lượt này chưa áp dụng migration lên cloud |

Môi trường chạy Node v24.16.0 và npm 11.13.0 trên Windows. Đã kiểm tra bố cục đăng nhập ở 1280 px và 360 px. Các kiểm thử cục bộ xác nhận phiên, từ chối sai nguồn, khóa tài khoản, quyền ADMIN và RLS. Phần Supabase được giả lập trong Playwright. PGlite thực thi SQL và policy PostgreSQL với hàm JWT và role test.

Giả định cho một quán. STAFF đọc hàng đợi đang xử lý của quán và lịch sử POS của chính mình. ADMIN đọc hồ sơ và audit. Quyền nghiệp vụ phân theo vai trò ở `docs/12_SECURITY_REQUIREMENTS.md`. Danh sách trong Phase 3 chỉ đọc, tối đa 100 hồ sơ. Người vận hành Supabase cấp vai trò hoặc khóa hồ sơ bằng quyền quản trị DB. Còn việc kiểm chứng migration, đăng nhập và RLS trên Supabase dev thật. Lượt này chưa thay đổi dữ liệu từ xa.

Sau Phase 3, chủ dự án xác nhận đã đăng nhập ADMIN trên Supabase dev. Xác nhận này ghi nhận thao tác của chủ dự án. Các lần kiểm thử tự động ghi ở trên chạy cục bộ.

## Giai đoạn 4 — Đã triển khai và kiểm thử cục bộ

- [x] Nhận diện Hiên Cà Phê, token ngữ nghĩa, phông chữ tiếng Việt cục bộ, bộ component shadcn/ui và ảnh WebP. Cấu trúc và tên tệp ảnh được liệt kê trong [đặc tả giao diện](docs/08_UI_UX_DESIGN.md).
- [x] Layout quản trị bảo vệ với sidebar thu gọn, drawer mobile, đường dẫn, menu tài khoản và đăng xuất. Điều hướng theo sáu vai trò. Danh sách nhân viên giữ quyền ADMIN.
- [x] Dashboard tách tiền thực thu khỏi doanh thu ghi nhận. Chỉ số, biểu đồ, đơn gần đây, kho và bàn hiển thị trạng thái trống khi thiếu dữ liệu.
- [x] Trang khách công khai, thực đơn xem trước với tìm kiếm và bộ lọc, tùy chỉnh món, giỏ trống, bố cục thanh toán và tiến độ đơn. Giao diện đăng nhập dùng lại Server Actions từ Phase 3.
- [x] Chụp và xem ảnh giao diện trên desktop 1440 × 1000 px và mobile 375 × 812 px. Kiểm tra thêm bố cục ở 768 và 1280 px. Ảnh và prompt tạo ảnh có trong [đặc tả giao diện](docs/08_UI_UX_DESIGN.md).

| Kiểm tra ngày 01/12/2026 | Kết quả |
|---|---|
| `npm.cmd run lint` | PASS, exit 0 |
| `npm.cmd run typecheck` | PASS, exit 0 |
| `npm.cmd run build` | PASS, exit 0, bản Next.js production |
| `npm.cmd run test:db` | PASS, 24 kiểm tra Phase 2 và 11 kịch bản Phase 3 bằng PGlite |
| `$env:PLAYWRIGHT_CHANNEL='chrome'; npm.cmd run test:e2e` | PASS, 21 kịch bản trên bản production, gồm 10 hồi quy Auth/RBAC và 11 kịch bản Phase 4 |
| Độ tương phản token | Các cặp chữ chính được kiểm tra đạt 5,72:1 trở lên. Viền input đạt 3,26:1 trở lên trên hai nền kiểm tra. Viền focus đạt 6,18:1 trở lên trên hai nền đó. |
| Kiểm thử Phase 4 với Supabase dev thật | Chưa chạy. Bộ Playwright dùng Auth/Data API giả lập. |

Kịch bản DB thay UID trong bản sao script bootstrap khi chạy test, nên kiểm tra hoạt động độc lập với UID đã được cấu hình cục bộ. Migration, RLS và các hàm Auth của ứng dụng giữ nguyên. Thay đổi có sẵn của người vận hành trong script bootstrap nằm ngoài commit Phase 4.

Dashboard và các mục điều hướng chưa kết nối nghiệp vụ. Phần cần hoàn thiện ở các giai đoạn tương ứng gồm nguồn dữ liệu dashboard, quản lý thực đơn và bàn, xác thực phiên QR, lưu giỏ, tạo đơn, thanh toán, kho và báo cáo. Mức giá thực đơn trong Phase 4 là dữ liệu minh họa. Danh sách nhân viên tiếp tục đọc tối đa 100 hồ sơ.

## Giai đoạn 4.1 — Trải nghiệm điện ảnh trang khách

- [x] Hero phủ chiều rộng và một viewport trên desktop, tablet và mobile. GSAP ScrollTrigger đồng bộ năm khung WebP và lời dẫn theo vị trí cuộn. Nút vào thực đơn hiện ngay, liên kết bỏ qua đi thẳng đến phần giới thiệu.
- [x] Ảnh đầu ưu tiên tải. Thiết bị có tín hiệu tiết kiệm dữ liệu, cấu hình thấp hoặc giảm chuyển động dùng ảnh tĩnh. Các ảnh tiếp theo chỉ bật chuỗi sau khi giải mã. Thiếu media vẫn cuộn thường và vào thực đơn được.
- [x] Thực đơn ở URL kiểu QR mở trực tiếp. Quy trình Auth, phân quyền, migration và các trang quản trị giữ nguyên. Thay đổi có sẵn trong script bootstrap nằm ngoài commit.
- [x] Đã chụp màn hình production và lập storyboard, prompt tiếng Anh cùng thông số cho video tương lai. Bản hiện tại dùng 10 tệp WebP cục bộ, gồm năm cảnh với hai tỷ lệ. [Tài liệu media và ảnh chụp](docs/08_UI_UX_DESIGN.md#phase-41--cà-phê-sữa-đá-qua-năm-khung-hình)

| Kiểm tra ngày 01/12/2026 | Kết quả |
|---|---|
| `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build` | PASS, exit 0 |
| `npm.cmd run test:db` | PASS, 24 kiểm tra Phase 2 và 11 kịch bản Phase 3 bằng PGlite |
| `$env:PLAYWRIGHT_CHANNEL='chrome'; npm.cmd run test:e2e` | PASS, 28 kịch bản trên production cục bộ. Gồm 21 kiểm tra hồi quy và 7 kiểm tra Phase 4.1. |
| Chuỗi ảnh | Đã xác minh trình duyệt tải 5 ảnh ngang thật, tiến qua từng cảnh và quay lại cảnh đầu. Bản dọc chạy trên viewport 375 × 812 px. Ảnh tĩnh đã kiểm tra riêng khi thiếu media, giảm chuyển động và mô phỏng bộ nhớ thấp. |
| Next.js Dev | Tái hiện favicon 404 và cảnh báo ảnh LCP trên Chrome sạch. Sau khi sửa, sáu URL khách/đăng nhập ở 1440 × 900 và 375 × 812 đều truy cập được, với 0 lỗi HTTP hoặc cảnh báo ở console trong lần kiểm tra. Ảnh trang đăng nhập tải trên desktop và không tải trên mobile. |

Next.js Dev ghi chẩn đoán `instant` khi luồng `NEXT_REDIRECT` đưa truy cập ẩn danh từ `/admin` về `/login`. Chuyển hướng thực tế và đăng nhập ADMIN được xác minh trong bộ hồi quy production với Supabase giả lập. Giữ kiểm tra Dev và logic xác thực. Đặt `agentRules: false` để dừng việc `next dev` tự chèn khối hướng dẫn vào `AGENTS.md`.

Áp dụng frontend-design và ImageGen tích hợp. Các skill scroll-craft và GSAP nêu trong brief không có trong kho cài đặt đã kiểm tra. Timeline dùng tài liệu GSAP chính thức. Phần media đã xác minh là chuỗi WebP và ảnh tĩnh. Storyboard và prompt video đã lưu để dùng cho lần dựng sau. Kiểm thử cuộn và bố cục chạy trên Chrome với viewport mô phỏng, chưa chạy trên điện thoại thật.

## Giai đoạn 5 — Thực đơn, bàn và phiên QR

- [x] `ADMIN` và `MANAGER` hoạt động quản lý danh mục, đồ uống, ảnh, giá, kích cỡ, topping và liên kết dùng kèm. Các trang có tìm kiếm, bộ lọc, xác nhận khi ngừng hoạt động và giữ bản ghi lịch sử.
- [x] Quản lý bàn và phiên tại `/admin/tables` và `/admin/qr`. Phiên có hạn bốn giờ. Quản lý vừa mở hoặc đổi phiên có thể tải PNG, sao chép liên kết và in thẻ Hiên Cà Phê. PostgreSQL chỉ lưu SHA-256 của token. Đổi mã, đóng phiên và ngừng bàn đều thu hồi mã cũ.
- [x] `/menu` và `/api/menu` đọc dữ liệu Supabase công khai đã giới hạn trường. Khách xem món, tìm không dấu, xem phụ thu và trạng thái **Tạm hết** mà không cần tài khoản. Quét QR hợp lệ hiển thị đúng bàn và cấp cookie khách giới hạn. Mã sai, hết hạn hoặc đã đóng vẫn cho xem thực đơn.
- [x] Hai migration bổ sung cờ khả dụng, các RPC kiểm quyền, audit, và kho ảnh với quyền tải lên giới hạn. Các migration cũ, seed Phase 2 và thay đổi có sẵn của người vận hành trong script bootstrap được giữ nguyên.
- [x] Hướng dẫn triển khai Windows LAN và Vercel, cùng ảnh từ bản production cục bộ. [Cấu hình môi trường](docs/15_DEPLOYMENT_GUIDE.md#phase-5--supabase-qr-trên-lan-và-vercel) · [Ảnh chụp](docs/08_UI_UX_DESIGN.md#ảnh-chụp-phase-5)

| Kiểm tra ngày 01/12/2026 | Kết quả |
|---|---|
| `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build` | PASS trên Windows, bản production Next.js 16.4.6 |
| `npm.cmd run test:db` | PASS, 24 kiểm tra Phase 2, 11 kịch bản Phase 3 và 4 kịch bản Phase 5 trên PGlite. Trình chạy Node ghi 16 kết quả khi tính thêm nhóm test Phase 3. |
| `$env:PLAYWRIGHT_CHANNEL='chrome'; npm.cmd run test:e2e -- phase5.spec.ts` | PASS, 3 kịch bản Phase 5 trên Chrome với bản production cục bộ |
| `$env:PLAYWRIGHT_CHANNEL='chrome'; npm.cmd run test:e2e` | PASS, toàn bộ 31 kịch bản, gồm 10 hồi quy Auth, 18 hồi quy giao diện Phase 4 và 4.1, và 3 kịch bản Phase 5 |
| Supabase thật, Vercel, điện thoại trên LAN | Chưa chạy. Docker daemon cục bộ chưa sẵn sàng. Chưa áp dụng hai migration hoặc thay đổi dữ liệu từ xa. |

Playwright mô phỏng Supabase Auth và lớp HTTP của Supabase. CRUD, truy vấn menu và kiểm quyền upload thực thi SQL/PGlite với dữ liệu test. Kịch bản kiểm tra file tải về là PNG, link đúng origin cấu hình, chế độ in và cookie khách. Kiểm tra DB xác nhận khóa duy nhất và từ chối mở trùng, chưa chạy tải cạnh tranh nhiều kết nối trên Supabase thật.

Món và tùy chọn thiếu định lượng hợp lệ hiển thị **Tạm hết**. Phase 5 đọc công thức hiện có để xác định trạng thái hiển thị. Thiết lập công thức, kiểm tồn khi đặt, lưu giỏ và tạo đơn thuộc những giai đoạn sau. Tải ảnh và ghi thông tin món là hai thao tác riêng. Nếu ghi món thất bại sau tải, ảnh có thể còn trong bucket dù chưa được gắn. Thẻ QR có hạn cố định bốn giờ, và trang quản lý lấy trạng thái mới khi tải lại hoặc sau thao tác thành công.

Việc còn lại của Phase 5 trên môi trường triển khai gồm đối chiếu migration và chính sách Storage trên Supabase dev, thử QR trên điện thoại qua LAN hoặc HTTPS, và kiểm tra hai kết nối DB mở phiên đồng thời. Phase 8 dành cho thanh toán mô phỏng, tiền mặt và hóa đơn nội bộ. Thanh toán QR thật qua payOS thuộc Phase 10.1 theo yêu cầu bổ sung.

### Bổ sung quyền ADMIN cho các phân hệ Phase 5

Commit `4ec0525` giới hạn các phân hệ Phase 5 cho `MANAGER` ở sidebar, Server Actions, RPC và RLS tải ảnh. Bản sửa bổ sung `ADMIN` đang hoạt động vào năm trang danh mục, đồ uống, topping, bàn và QR. Sidebar, kiểm quyền khi mở URL và Server Actions dùng cùng danh sách vai trò. Migration `20261201090500_phase5_admin_management.sql` cập nhật quyền thực thi trong RPC và điều kiện tải ảnh của bucket `menu-images`. Quyền truy cập bảng trực tiếp vẫn theo Phase 3. [Ma trận quyền](docs/12_SECURITY_REQUIREMENTS.md#quyền-quản-lý-phase-5)

| Kiểm tra ngày 01/12/2026 | Kết quả |
|---|---|
| `node --test tests/db/phase5.mjs` trước khi sửa | Tái hiện hai lỗi `42501` khi ADMIN gọi RPC và tải ảnh |
| `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build` | PASS |
| `npm.cmd run test:db` | PASS, 24 kiểm tra Phase 2, 11 kịch bản Phase 3 và 5 kịch bản Phase 5 trên PGlite |
| `$env:PLAYWRIGHT_CHANNEL='chrome'; npm.cmd run test:e2e` | PASS, 32 kịch bản trên bản production cục bộ. ADMIN mở được năm trang từ sidebar, lưu danh mục và mở phiên bàn. Hồi quy MANAGER, STAFF và khách không phiên đạt. |

Kiểm thử DB xác nhận bốn vai trò ngoài phạm vi, hồ sơ khóa và khách ẩn danh bị chặn ở RPC và Storage. Cả ADMIN và MANAGER vẫn bị từ chối khi ghi trực tiếp bảng hoặc đọc `token_hash`. Lượt này kiểm thử bằng PostgreSQL nhúng và Supabase Auth/HTTP giả lập. Migration mới chưa được áp dụng hay xác minh trên Supabase từ xa. Chỉnh sửa cục bộ trong script bootstrap nằm ngoài commit.

### Ảnh và chi tiết món trên thực đơn khách

Người dùng đã xác nhận điện thoại quét QR qua LAN và nhận diện bàn B01. Truy vấn chỉ đọc trên Supabase đang kết nối xác nhận ba danh mục đều hoạt động và có bốn bản ghi món. RPC công khai trả đúng một món. Cà phê sữa chưa có ảnh, kích cỡ hoặc topping. Giao diện cũ bỏ nút tùy chỉnh khi thiếu cả hai nhóm tùy chọn.

| Món trên Supabase khi kiểm tra | Đang bật | Công thức hợp lệ | Ảnh |
|---|---|---|---|
| Cà phê sữa | Có | Có | Chưa gắn |
| Bạc xỉu | Không | Không | Chưa gắn |
| Matcha Latte | Không | Không | Chưa gắn |
| Trà đào cam sả | Không | Không | Chưa gắn |

Thẻ món có thể mở bằng chạm, nhấp hoặc Enter để xem ảnh, giá và mô tả nếu đã nhập. Hộp thoại cho xem trước kích cỡ và topping có trong dữ liệu. Script gắn ảnh dùng đúng bốn tệp WebP của Phase 4, đối chiếu tên món trong đúng danh mục và chỉ điền ảnh còn thiếu. Script chờ được phép cập nhật dữ liệu, và lượt này chỉ đọc Supabase từ xa. [Quy trình kiểm tra và gắn ảnh](docs/15_DEPLOYMENT_GUIDE.md#gắn-ảnh-có-sẵn-cho-các-món-phase-5)

| Kiểm tra ngày 01/12/2026 | Kết quả |
|---|---|
| Supabase từ xa, chỉ đọc | PASS, xác minh bốn bản ghi, trạng thái kích hoạt, ảnh và công thức; đối chiếu với RPC công khai |
| `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build` | PASS |
| `npm.cmd run test:db` | PASS, gồm kiểm thử điền đúng ảnh, giữ ảnh đã có, chạy lặp và giữ nguyên trạng thái, công thức, giá |
| `$env:PLAYWRIGHT_CHANNEL='chrome'; npm.cmd run test:e2e` | PASS, 33 kịch bản trên bản production cục bộ. Ảnh trong thẻ và hộp thoại đã tải và giải mã ở 1440 × 900 và 375 × 812. Hồi quy QR, tùy chọn món và phân quyền đạt. |

## Giai đoạn 6 — Đặt món QR

- [x] Chi tiết món lấy ảnh, giá và lựa chọn từ Supabase. Món có công thức mặc định đặt được khi không có kích cỡ hoặc topping. Các mức đường và đá ngoài mặc định chỉ hiện khi có định lượng theo phiên bản công thức. Ghi chú phục vụ được lưu cùng cấu hình và số lượng.
- [x] Giỏ lưu tạm trên trình duyệt theo ID phiên đã xác minh. Hỗ trợ thêm, sửa, tăng giảm, xóa dòng và xác nhận khi xóa hết. Khi đổi bàn, đổi mã hoặc hết hạn, giỏ cũ được loại bỏ. Token QR nằm trong cookie HttpOnly.
- [x] Kiểm tra giá và tồn trước khi khách xác nhận. Nếu giá thay đổi, hiển thị giá mới và yêu cầu xác nhận lại. Giao dịch PostgreSQL xác minh phiên, chuẩn hóa nội dung, tính giá VND, khóa nguyên liệu và ghi đơn QR `PENDING` cùng snapshot và giữ tồn. Gửi lặp cùng khóa và nội dung trả lại đơn đã ghi, còn khác nội dung trả lỗi xung đột.
- [x] Đơn mới hiển thị **Chưa thanh toán** và chỉ xem được trong phiên đã tạo. Kiểm tra trạng thái qua HTTP. Đơn bỏ dở có hạn giữ 15 phút. Hàm thu hồi hủy đơn đủ điều kiện, giảm `reserved`, lưu trạng thái `RELEASED` và audit trong cùng giao dịch. Đơn đã tiếp nhận hoặc có khoản thu đang chờ hay đã xác nhận được giữ lại.
- [x] Migration `20261201090600_phase6_customer_orders.sql` bổ sung RPC và các cột cần thiết. Script lập lịch và credential server được ghi ở hướng dẫn triển khai. Chỉnh sửa cục bộ trong `supabase/bootstrap_first_admin.sql` nằm ngoài commit.

Kiểm tra baseline trước khi sửa đạt 16 kịch bản Playwright của Phase 4 và 5, gồm quản trị, ảnh món và QR. Truy vấn chỉ đọc trên Supabase đang cấu hình cho thấy bốn món đều đã bật và đã gắn ảnh. Chỉ Cà phê sữa có công thức hợp lệ. Ba món còn lại hiển thị **Tạm hết**, và Phase 6 từ chối đưa vào đơn. Không có thao tác ghi trên Supabase từ xa. Dữ liệu thêm cho topping, kích cỡ và đường đá chỉ nằm trong bộ kiểm thử. Người dùng đã xác nhận quét QR bàn B01 qua LAN ở Phase 5.

| Kiểm tra ngày 01/12/2026 | Kết quả |
|---|---|
| `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build` | PASS trên Windows. Lint chạy riêng để tránh xung đột lúc Playwright tạo lại thư mục kết quả. |
| `npm.cmd run test:db` | PASS, gồm hồi quy Phase 2, 3, 5 và 6 kịch bản mới bằng PGlite. Đã kiểm tra rollback sau khi ghi dòng đơn, giữ nguyên `on_hand`, và số bản ghi thanh toán, hóa đơn, xuất kho, kế toán do đặt đơn bằng 0. |
| `npm.cmd run test:db:concurrency` | PASS trên PostgreSQL 17.12 cục bộ. Hai kết nối tranh phần tồn cuối chỉ ghi một đơn. Hai kết nối gửi lại cùng khóa nhận cùng đơn và không giữ tồn lần hai. |
| `$env:PLAYWRIGHT_CHANNEL='chrome'; npm.cmd run test:e2e` | PASS, 36 kịch bản trên bản production cục bộ, gồm 33 hồi quy và 3 kịch bản Phase 6. |
| Supabase từ xa và điện thoại | Baseline Phase 5 đã xác minh chỉ đọc. Phase 6 chưa áp dụng migration, chưa bật và xác minh job Cron trên Supabase, chưa đặt đơn thật từ điện thoại qua LAN. |

Ảnh chụp bằng Chrome trên bản production cục bộ, với Supabase Auth và HTTP giả lập cùng SQL chạy trên PGlite. [Tùy chỉnh món trên mobile](docs/phase6/tuy-chinh-mobile.png) · [Giỏ hàng trên mobile](docs/phase6/gio-hang-mobile.png) · [Báo giá mới trên mobile](docs/phase6/xac-nhan-mobile.png) · [Đơn chưa thanh toán trên desktop](docs/phase6/don-desktop.png)

Sau khi được phép triển khai lên Supabase dev, áp dụng migration, đặt `SUPABASE_SECRET_KEY` chỉ ở server và bật job thu hồi hàng phút trước khi mở đặt món. Cần kiểm tra thực tế trên điện thoại và xem lịch sử chạy của job. [Hướng dẫn triển khai Phase 6](docs/15_DEPLOYMENT_GUIDE.md#phase-6--đặt-món-qr-và-thu-hồi-giữ-tồn)

### Sửa lỗi gọi món qua HTTP LAN trên Safari

Trên commit `03852ff`, Next.js Dev chưa cho phép origin của QR kết nối tới `/_next/hmr`. Nhật ký tại máy ghi nhận yêu cầu từ `192.168.0.102` bị chặn. Trong kiểm thử đối chứng trên Chromium và WebKit, khi bỏ IP này khỏi danh sách cho phép, HTML vẫn hiển thị B03 và API kiểm tra phiên trả 200 khi gọi trực tiếp. Chạm nút món không mở hộp thoại. Trên cả menu và giỏ, trình duyệt gửi **0 yêu cầu** kiểm tra phiên trong thời gian quan sát. React chưa gắn được tương tác và giỏ giữ nguyên nội dung chờ do máy chủ render. Cả hai engine đều báo `isSecureContext=false`, thiếu `crypto.randomUUID` và có `crypto.getRandomValues`. Giỏ đã dùng hàm cuối để tạo UUID v4 từ commit gốc.

Ngoài lỗi Dev, ban đầu máy chủ thiếu `SUPABASE_SECRET_KEY`. Menu và nhãn bàn dùng quyền đọc công khai, còn kiểm tra phạm vi giỏ và xác nhận đơn cần RPC riêng cho server. Kiểm tra chỉ đọc trên Supabase xác nhận migration `20261201090600` đã ghi trong lịch sử, các RPC `phase6_menu_choices`, `phase6_session` đã có và B03 có phiên còn hạn tại thời điểm kiểm tra. Sau khi người vận hành cấu hình khóa, máy chủ gọi RPC phiên thành công với một hash ngẫu nhiên, kết quả trả về rỗng như dự kiến.

- Next.js Dev cho phép đúng IPv4 riêng lấy từ `NEXT_PUBLIC_APP_URL`. Trang menu chờ request thật trước khi khởi tạo Supabase để tránh lỗi `Date.now()` trong lúc prerender. Bài thử xác nhận origin QR tải được tài nguyên Dev, còn origin ngoài danh sách nhận 403.
- Giỏ giới hạn mỗi lần kiểm tra phiên ở 10 giây, có thông báo lỗi và nút **Thử lại kết nối**. Khi RPC đặt món gián đoạn, mã bàn do tra cứu QR công khai xác minh chỉ dùng để hiển thị. Tạo giỏ, báo giá và theo dõi đơn vẫn yêu cầu phiên do backend xác thực. Khi kết nối phục hồi, giỏ của cùng phiên giữ các món đã chọn.
- Cookie vẫn là HttpOnly, SameSite=Lax, path=/ và bật Secure với tiền tố `__Host-` ở production. Khi trình duyệt chặn bộ nhớ, giỏ hoạt động trong lần điều hướng hiện tại. Kiểm thử tải lại trang với bộ nhớ được phép cũng khôi phục đúng giỏ.

| Kiểm tra | Kết quả |
|---|---|
| Lint, typecheck, production build | Đạt cả ba lệnh. |
| DB và cạnh tranh | Đạt `test:db` (24 kiểm tra Phase 2 và 24 kết quả Node). Đạt `test:db:concurrency` trên PostgreSQL 17.12 với hai kết nối cho phần tồn cuối và gửi lặp cùng khóa. |
| Playwright production | Đạt toàn bộ 36 kịch bản Chrome với dữ liệu kiểm thử. |
| Next.js Dev qua `http://192.168.0.102:3114` | Đạt 6/6, ba kịch bản trên Chromium và ba trên WebKit. Đã chạm ảnh và nút chi tiết, thêm món, tải lại giỏ, xác nhận và theo dõi đơn đúng B03. Đã thử timeout, thử lại sau gián đoạn RPC và chặn localStorage. Đơn kiểm thử chỉ ghi trong PGlite. |
| Menu Supabase thật qua `http://192.168.0.102:3000` | Đạt kiểm tra chỉ đọc trên cả WebKit và Chrome. Chạm ảnh Cà phê sữa mở chi tiết. Trình duyệt mới chưa quét QR thấy hướng dẫn quét mã, mở được giỏ trống và API phiên trả 401. |

Việc nghiệm thu còn lại là quét QR B03 trên iPhone thật sau bản sửa. Lượt này không tạo đơn trên Supabase từ xa hoặc áp dụng migration. [Cách chạy bộ hồi quy LAN](docs/15_DEPLOYMENT_GUIDE.md#kiểm-tra-safari-qua-http-trong-mạng-lan)

### Giai đoạn 6.1 — Hoàn thiện tùy chỉnh món

Người vận hành xác nhận hộp thoại mở được trên iPhone thật sau commit `3092c69`. Đọc hai RPC thực đơn công khai trên Supabase cho thấy cả bốn món chưa có mô tả, size hoặc topping. Chỉ Cà phê sữa đang phục vụ, với một công thức mặc định chưa cấu hình đường hoặc đá.

- Hộp thoại mobile giữ ảnh, mô tả và giá gốc ở đầu. Thẻ size, đường và đá cuộn cùng checkbox topping và ghi chú. Chân hộp thoại giữ số lượng, tổng tiền và nút thêm giỏ. Giá mỗi ly cộng phụ thu theo size và số phần topping. Giỏ, báo giá và trang theo dõi đơn hiển thị lựa chọn của từng dòng.
- Script `supabase/seed_phase61_customization.sql` bổ sung 12 công thức size cho bốn món có sẵn. Giá mẫu của S/M/L lần lượt cộng 0, 5.000 và 10.000 VND. Trân châu, thạch cà phê và kem sữa có giá mẫu lần lượt 5.000, 5.000 và 10.000 VND mỗi phần. Script giữ giá, ảnh, tồn, giá bình quân và trạng thái công bố đang có. Công thức cùng tên đã có dữ liệu cần đối chiếu trước khi triển khai. Nguyên liệu mới khởi đầu ở mức 0.
- Migration `20261201090700` mở rộng mã đường và đá, giữ tương thích giỏ và khóa idempotency Phase 6. Máy chủ vẫn tính từ đúng phiên bản công thức và chỉ giữ tồn khi xác nhận thành công. Với ví dụ đã kiểm tra, Cà phê sữa L có thạch, không thêm đường và thêm đá giữ 45 ml sữa đặc, 252 g đá và 25 g thạch. Hai Matcha Latte M chọn đường thêm 70%, không đá, trân châu và kem sữa giữ 21 g đường, 60 g trân châu và 50 ml kem sữa.

| Kiểm tra ngày 01/12/2026 | Kết quả |
|---|---|
| `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build` | Đạt. |
| `npm.cmd run test:db` | Đạt 24 kiểm tra nền và 25 kết quả Node. Xác minh import chạy lặp, dữ liệu cũ, tồn thiếu, tổng đơn 180.000 VND, snapshot và giữ tồn theo lựa chọn. |
| `npm.cmd run test:db:concurrency` | Đạt trên PostgreSQL 17.12, gồm tranh phần tồn cuối và gửi lại cùng khóa. |
| Playwright HTTP LAN | Đạt 8/8 qua `http://192.168.0.102:3114` với Chromium và WebKit. Kiểm tra chọn size S/M/L, nhiều topping, sửa giỏ và theo dõi đơn. Đã xem ảnh hộp thoại 375 × 667. |
| Playwright production | Đạt 35/36 trong lần chạy toàn bộ, gồm mọi bài kiểm tra thực đơn, giỏ và đặt món. Bài làm mới phiên Auth ghi nhận 2 lượt khi mong đợi 1. Chạy riêng toàn bộ bộ Auth sau đó đạt 10/10 trên cùng bản build. |

Định lượng và đơn giá nhập kho chỉ dùng để minh họa bài tập. Kết quả trên Supabase thật được ghi ở phần đối chiếu bên dưới. [Quy trình chuẩn bị dữ liệu phát triển](docs/15_DEPLOYMENT_GUIDE.md#dữ-liệu-minh-họa-tùy-chỉnh-phase-61) · [Định lượng và chi phí minh họa](docs/11_INVENTORY_MANAGEMENT.md#công-thức-minh-họa-phase-61)

#### Đối chiếu dự án Supabase liên kết

Ngày 01/12/2026, dự án `coffee-management-system` (ref `sismpvfeaobawthbihoz`) khớp URL trong `.env.local`. Lịch sử đã có migration `20261201090700` và `db push --remote --dry-run` xác nhận không có migration chờ. Truy vấn xác nhận cả bốn món đang bật cờ bán, cơ sở dữ liệu có một công thức gốc và chưa có size, topping hay tùy chọn đường, đá. Trên HTTP LAN cổng 3000, Chromium và WebKit dùng Supabase thật đều mở được chi tiết Cà phê sữa và thấy thiếu các lựa chọn.

Đã chuẩn bị script `supabase/stock_phase61_customization.sql` cho phiếu nhập mẫu `DEMO61-RESTOCK` trị giá 653.750 VND. Thử cục bộ xác nhận 11 dòng nhập và 11 biến động `IN`, giữ tồn cũ, chạy lặp không ghi thêm, đủ để kiểm tra 12 size và chưa phát sinh phiếu chi. Lint, typecheck và `test:db` đạt.

Bộ duyệt tự động đã chặn lần ghi đầu vì CLI gắn nhãn `production`. Người vận hành sau đó xác nhận chính ref `sismpvfeaobawthbihoz` là cơ sở dữ liệu phát triển và demo học tập, đồng thời cho phép nhập cấu hình và phiếu mẫu. Đã áp dụng hai script trong một giao dịch. Giao dịch kiểm tra migration và đủ tồn cho 12 kích cỡ trước khi ghi nhận kết quả. Cả bốn món đã bật cờ bán từ trước. Sau khi có công thức và tồn, thực đơn công khai xác nhận cả bốn đều phục vụ được.

| Đối chiếu trên Supabase thật | Kết quả |
|---|---|
| Cấu hình | 12 size S/M/L, 3 topping, 12 công thức size và 93 lựa chọn đường hoặc đá. Mỗi size có 4 mức đá. Ba món có đường thêm có 5 mức đường. Bạc xỉu chỉ có lựa chọn đá và topping thích hợp. |
| Nhập kho | Đúng một phiếu `DEMO61-RESTOCK` trạng thái `POSTED`, 11 dòng và 11 biến động `IN`, đều đối chiếu tổng 653.750 VND. Đủ nguyên liệu cho từng size kể cả mức đá cao nhất và ba phần của mỗi topping áp dụng. Năm nguyên liệu gốc giữ số tồn và giá bình quân cũ. Phiếu nhập mẫu chưa thanh toán. |
| Dữ liệu cũ | Đối chiếu trước và sau khớp cả 15 nhóm, gồm giá và ảnh, công thức gốc, Auth, hồ sơ, đơn, giữ tồn, thanh toán, hóa đơn, phiếu thu chi, kế toán và lịch sử nhập tồn. |
| Ứng dụng thật | Chromium và WebKit truy cập `http://192.168.0.102:3000/menu` với dữ liệu Supabase thật. Đã mở chi tiết cả bốn món và kiểm tra từng nhóm lựa chọn. Một ly Cà phê sữa đổi giá 35.000 → 40.000 → 45.000 → 50.000 → 60.000 VND khi chọn M, L, thạch và kem sữa. |
| Giá phía máy chủ | Hàm tính giá dùng khi đặt đơn trả đúng các mức trên và 120.000 VND cho hai ly L, 30% đường thêm, thêm đá, mỗi ly một phần thạch và một phần kem sữa. Chạy trong giao dịch chỉ đọc. |

Lượt xác minh dùng hộp thoại xem thực đơn và hàm tính giá trên Supabase. Chưa gửi đơn thật hoặc kiểm lại Phase 6.1 trên iPhone vật lý.

## Giai đoạn 7 — Bảng đơn nhân viên và Realtime

- `/admin/orders` hiển thị đơn đã lưu, có tìm kiếm, bộ lọc, sắp xếp, 24 đơn mỗi trang và lịch sử riêng. Chi tiết dùng giá, kích cỡ, topping và ghi chú đã lưu. Dashboard hiển thị số đơn và phân bố trạng thái. Quản lý bàn phân biệt phiên QR và các nhóm đơn theo trạng thái.
- ADMIN, MANAGER và STAFF thao tác trong phạm vi vai trò. CASHIER đọc đơn. PostgreSQL khóa đơn khi tiếp nhận hoặc hủy, đối chiếu trạng thái nhân viên đang xem và lưu lịch sử có thời điểm, người thực hiện và lý do hủy. Trả giữ kho trong cùng giao dịch hủy. Đơn QR chưa có khoản thu đang chờ hoặc đã xác nhận vẫn hết hạn sau 15 phút kể từ lúc đặt, kể cả khi đã tiếp nhận. Phiên bàn còn đơn đang xử lý bị chặn đóng và đổi QR.
- Một đăng ký Realtime dùng RLS trên `order_feed`. Tín hiệu chỉ có số phiên bản và yêu cầu tải lại qua API nhân viên. Gộp tín hiệu lặp, tải lại sau reconnect và kiểm tra dự phòng mỗi 12 giây. Âm báo bật qua thao tác người dùng. Khách xem trạng thái và lịch sử qua API theo cookie QR, làm mới mỗi 8 giây khi đơn đang xử lý.

| Kiểm tra ngày 01/12/2026 | Kết quả |
|---|---|
| Baseline Phase 6/6.1 | 13/13 kịch bản Auth và đặt món trên bản production cục bộ. Hồi quy LAN 8/8. |
| Lint, typecheck, production build | Đạt. |
| `npm.cmd run test:db` | Đạt 24 kiểm tra nền và 26 kết quả Node. Bao gồm quyền RPC/feed, giá lịch sử, hủy và trả giữ, hết hạn sau tiếp nhận, chặn pha chế khi chưa thanh toán và đối chiếu chứng từ. |
| `npm.cmd run test:db:concurrency` | Đạt trên PostgreSQL 17.12 với publication cục bộ và các kết nối độc lập. Hai nhân viên tranh tiếp nhận hoặc hủy cùng đơn chỉ ghi một lần. Giữ tồn và idempotency của Phase 6 tiếp tục đạt. |
| Playwright production | 38/38 trên Chrome, gồm 10 kiểm tra Auth. WebSocket Realtime và Supabase Auth/HTTP được giả lập, nghiệp vụ lưu và đọc đơn chạy SQL trong PGlite. Đã xác minh thông báo lặp, reconnect tải lại thay đổi bị lỡ, JWT mới và dọn đăng ký khi đăng xuất. Fixture Auth mô phỏng cửa sổ dùng lại refresh token 10 giây để các yêu cầu SSR đồng thời nhận cùng một lần xoay. [Tài liệu Supabase Auth](https://supabase.com/docs/guides/auth/sessions) |
| HTTP LAN | 8/8 trên Chromium và WebKit qua `http://192.168.0.102:3114`. Mỗi kịch bản dùng bàn riêng để kiểm tra luồng QR cùng quy tắc bảo vệ phiên của Phase 7. |

Ảnh kiểm thử trên Chrome. [Desktop](docs/phase7/orders-desktop.png) · [Tablet](docs/phase7/order-detail-tablet.png) · [Mobile](docs/phase7/tracking-mobile.png)

Migration `20261201090800_phase7_order_workflow.sql` được kiểm tra cục bộ. Supabase thật chưa áp dụng migration Phase 7 và chưa kiểm tra Realtime trên cloud. Pha chế, xuất kho, thanh toán, hóa đơn, kế toán và tạo đơn POS thủ công còn phụ thuộc các giai đoạn tương ứng. [Hướng dẫn triển khai](docs/15_DEPLOYMENT_GUIDE.md#phase-7--bảng-đơn-và-realtime)

### Đối chiếu cổng nghiệm thu ngày 02/12/2026

Truy vấn chỉ đọc trên Supabase `coffee-management-system` (ref `sismpvfeaobawthbihoz`) xác nhận migration `20261201090800` đã có, RPC chuyển trạng thái tồn tại và `public.order_feed` đã thuộc publication `supabase_realtime`. Cơ sở dữ liệu có một đơn QR ở trạng thái `ACCEPTED` và một sự kiện audit `PENDING → ACCEPTED`. Dữ liệu này xác nhận chuyển trạng thái đã ghi trên Cloud. Thiết bị đặt đơn và việc nhận tín hiệu WebSocket chưa được xác minh qua các bản ghi đó.

Cổng Phase 8 còn thiếu các bằng chứng nghiệm thu Phase 7 sau.

- Safari trên iPhone thật quét QR bàn demo, chọn món và đặt đơn. Bảng nhân viên nhận tín hiệu Supabase Realtime, hiện đúng một thẻ đơn và cho phép nhân viên có quyền tiếp nhận. iPhone tự cập nhật sang **Đã tiếp nhận**, hiển thị lịch sử và trạng thái **Chưa thanh toán**.
- Bảng nhân viên mất mạng rồi kết nối lại, tải được thay đổi trong lúc mất kết nối và giữ một thẻ cho mỗi đơn. CASHIER chỉ đọc. Vai trò ngoài phạm vi bị từ chối. Đơn chưa thanh toán bị chặn pha chế và phiên còn đơn đang xử lý bị chặn đóng hoặc đổi QR.
- Hủy đơn chưa thanh toán có lý do trên Cloud và đối chiếu audit, trạng thái đơn, `reserved`, `on_hand` và chứng từ. Supabase hiện chưa cài `pg_cron` và chưa ghi sự kiện hết hạn. Cần xác minh bộ lập lịch chạy `phase6_release_expired` và một đơn QR đã tiếp nhận nhưng chưa thanh toán thực sự bị hủy, trả giữ đúng một lần sau hạn 15 phút.

Lượt này chỉ đọc Cloud và rà soát mã nguồn, tài liệu. Kết quả kiểm thử cục bộ của commit Phase 7 ở bảng phía trên. Việc ghi thêm dữ liệu hoặc cấu hình Cloud cần quyền riêng. Phase 8 dừng ở cổng nghiệm thu.

### Nghiệm thu trên Cloud và iPhone ngày 02/12/2026

- Đã xác minh dự án liên kết là `coffee-management-system` (`sismpvfeaobawthbihoz`) và giữ nguyên migration Phase 7 đã áp dụng. Phạm vi ghi trên Cloud gồm cấu hình Cron và tối đa hai đơn nghiệm thu ở bàn B10. B10 đã được chọn vì đang hoạt động, chưa có phiên mở hoặc đơn đang xử lý.
- Truy vấn chỉ đọc theo điều kiện của job không tìm thấy đơn đủ điều kiện hết hạn trước khi bật Cron. Cấu hình từ `supabase/schedule_phase6_expiration.sql` có job `hien-phase6-release-expired-orders` (ID `1`), bật lịch `* * * * *`, chạy `select public.phase6_release_expired(100)`. Lịch sử ghi lượt `1` lúc 02:05 và lượt `2` lúc 02:06 đều `succeeded` (giờ Việt Nam). Một đơn B03 có hạn 02:06:57.890, sau hai lượt đầu, được lịch xử lý lúc 02:07:00.097. Audit ghi `QR_RESERVATION_EXPIRED`. Đây là đơn có trước lượt thử B10.
- Chrome trên HTTP LAN đã nhận xác nhận đăng ký WebSocket từ Supabase Cloud. Truy cập API bảng đơn khi chưa đăng nhập trả `401 UNAUTHENTICATED`. Tại thời điểm kiểm tra, dự án chỉ có một hồ sơ đang hoạt động, vai trò ADMIN. `node --test tests/db/phase7.mjs` đạt 1/1 trên cơ sở dữ liệu cục bộ, gồm kiểm tra CASHIER chỉ đọc và vai trò ngoài phạm vi bị từ chối. Nghiệm thu các vai trò đó bằng tài khoản thật trên Cloud còn chờ.
- Lint, typecheck và `npm.cmd run test:db` đạt trong lượt này (24 kiểm tra nền, 26 kết quả Node). Playwright `phase7.spec.ts` đạt 2/2 trên Chrome cục bộ với Auth và Realtime giả lập. Bài kiểm tra quyền xác nhận CASHIER đọc được bảng nhưng API chuyển trạng thái trả `403`. WAREHOUSE bị từ chối ở trang, API bảng và API feed. Bộ kiểm tra DB còn xác nhận từ chối ACCOUNTANT và tài khoản không hoạt động khi đọc bảng đơn.

**Đơn 1 `H-73D643DAF6` tại B10.** Người vận hành xác nhận đã quét QR và đặt đơn bằng Safari trên iPhone vật lý. Cloud lưu 2 Cà phê sữa cỡ L, mỗi ly 45.000 VND cộng 5.000 VND thạch cà phê và 10.000 VND kem sữa, thành 120.000 VND. Lúc 02:11:11.941, Chrome nhận frame `postgres_changes` từ WebSocket Cloud cho `public.order_feed`, bản `4`, và bảng hiện đúng một thẻ có mã đơn, bàn B10, 2 ly và 120.000 ₫. Sau khi ADMIN tiếp nhận qua giao diện, Safari tự hiện **Đã tiếp nhận**, **Chưa thanh toán** và dòng lịch sử mà không tải lại. API pha chế trả `409 PAYMENT_REQUIRED`. Giao diện quản lý QR từ chối đóng phiên B10 trong lúc còn đơn đang xử lý.

Audit Cloud ghi `PENDING → ACCEPTED` lúc 02:12:09.174 và `ACCEPTED → CANCELLED` lúc 02:13:27.274 với nhân viên và lý do `[DEMO] Nghiệm thu Phase 7`. Safari tự hiện **Đã hủy**. WebSocket nhận tiếp bản `5` và `6`. Chín dòng giữ tồn chuyển từ `HELD` sang `RELEASED`, gồm 75 g cà phê, 90 ml sữa đặc, 420 g đá, 15 g đường, 165 ml nước, 50 g thạch, 50 ml kem sữa, 2 ly và 2 ống hút. Số `reserved` trở về mốc trước đơn. `on_hand` của cả 16 nguyên liệu giữ nguyên. Đơn có 0 thanh toán, 0 hóa đơn và 0 sự kiện kế toán.

**Đơn 2 `H-1BDAC334F6` tại B10.** Chrome báo mất kết nối lúc 02:13:39. iPhone đặt 1 Cà phê sữa cỡ S, giá 35.000 VND, lúc 02:15:21.229 trong thời gian bảng nhân viên mất mạng. Lúc 02:15:59.173 Cloud xác nhận đăng ký lại WebSocket. Bảng hiển thị đúng một thẻ đơn mới sau khi kết nối lại. ADMIN tiếp nhận lúc 02:16:05.299. iPhone xác nhận thấy **Đã tiếp nhận** và **Chưa thanh toán**. Hạn giữ tồn lưu trên Cloud là 02:30:21.256. Sau tiếp nhận, đối chiếu thấy 7 dòng `HELD` gồm 25 g cà phê, 30 ml sữa đặc, 150 g đá, 5 g đường, 55 ml nước, 1 ly và 1 ống hút. `on_hand` của 16 nguyên liệu giữ nguyên.

Lượt Cron `26` lúc 02:30 chạy thành công trước hạn. Lúc 02:30:38, đơn vẫn `ACCEPTED`, có 7 dòng `HELD` và 0 thanh toán. Lượt `27` chạy thành công từ 02:31:00.083 đến 02:31:00.119. Audit `QR_RESERVATION_EXPIRED` lúc 02:31:00.109 nằm trong lượt này và ghi `ACCEPTED → CANCELLED`, `RELEASED`, tác nhân hệ thống. Đơn đi qua hạn 15 phút gốc và được xử lý theo lịch. Chrome nhận WebSocket bản `9` lúc 02:31:00.505. Người vận hành xác nhận Safari tự hiện **Đã hủy** và dòng lịch sử khi giữ nguyên trang.

Sau lượt `28` lúc 02:32, đối chiếu vẫn có đúng một audit hết hạn tự động. Tất cả 9 dòng giữ tồn của đơn 1 và 7 dòng của đơn 2 ở trạng thái `RELEASED`. Cả `reserved` lẫn `on_hand` của 16 nguyên liệu khớp mốc trước hai đơn demo. Mỗi đơn có 0 thanh toán, 0 hóa đơn, 0 phiếu thu chi gắn thanh toán, 0 sự kiện kế toán và 0 biến động xuất kho. Hai đơn và audit được lưu lại để đối chiếu.

**Còn chờ trên Cloud.** Đăng nhập bằng CASHIER thật để đọc bảng đơn và xác nhận bị từ chối khi chuyển trạng thái. Đăng nhập bằng vai trò ngoài phạm vi như WAREHOUSE hoặc ACCOUNTANT để xác nhận trang và các API bảng đơn, feed bị từ chối. Kết quả cục bộ đã có ở trên. Lượt này dừng ở Phase 7.

## Giai đoạn 8 — Thanh toán và hóa đơn nội bộ

- Nền tham chiếu `d0454f7` ghi nhận đặt món, chuyển trạng thái, WebSocket và hết hạn Phase 7 trên Cloud và iPhone vật lý. Phân quyền Cloud của Phase 7 vẫn chờ tài khoản ngoài ADMIN. Lượt này xác minh mô hình vai trò bằng DB và trình duyệt cục bộ.
- Migration mới `20261201090900_phase8_payments.sql` dùng lại đơn, thanh toán, phiếu, giữ tồn và feed. QR chỉ chứa văn bản demo. Mỗi giao dịch xác nhận ghi một phiếu cùng giao dịch PostgreSQL. Trạng thái tiền suy từ giao dịch đã lưu, tách với tiến độ đơn. Lựa chọn tiền mặt chỉ báo cho thu ngân và giữ nguyên hạn 15 phút. Giao dịch giả lập mang cờ `simulated` và phân loại phiếu riêng.
- ADMIN, MANAGER và CASHIER có thể thu tiền mặt và hoàn một phần trước pha chế. ADMIN hoặc MANAGER hoàn hết số dư kèm hủy và lý do. Khóa hàng đơn đồng bộ với Cron. Số dư hoàn được kiểm tra lại, giữ tồn được trả đúng một lần và `on_hand` giữ nguyên.
- **Xác nhận thanh toán** hiển thị từ giao dịch đã ghi. **Hóa đơn nội bộ** dùng snapshot đơn và chỉ đọc sau khi đã phát hành. Dịch vụ phát hành đã kiểm tra bằng fixture đơn thực hiện đầy đủ trên DB cô lập. Điểm gọi trong giao dịch hoàn thành được ghi trong [quy tắc kế toán](docs/04_ACCOUNTING_RULES.md#chứng-từ-phase-8). Các bước pha chế, xuất kho và hoàn thành vẫn theo cổng vận hành hiện có. Các thao tác thu và hoàn trước pha chế ghi 0 xuất kho, doanh thu hoặc giá vốn.

| Xác minh Phase 8 | Kết quả |
|---|---|
| Lint, typecheck, production build | Đạt. Bản production dùng cấu hình kiểm thử cục bộ. |
| `npm.cmd run test:db` | Đạt 24 kiểm tra nền và 31 kết quả Node. Bao gồm chặn quyền, tiền và phiếu ghi nguyên tử, hoàn tác giao dịch khi lỗi ghi audit, trần hoàn, hóa đơn duy nhất và snapshot giá, size, topping, đường, đá. |
| `npm.cmd run test:db:concurrency` | Đạt 2/2 trên PostgreSQL 17.12 qua các kết nối độc lập. Cả hai thứ tự tranh khóa thanh toán và Cron đều đạt. Gửi lặp cùng khóa chỉ tạo một giao dịch và một phiếu. |
| Playwright production | Đạt 7/7 kịch bản Phase 6–8 trên Chrome với Auth và thông báo Realtime giả lập, nghiệp vụ chạy SQL trên PGlite. Đã kiểm tra mất phản hồi sau khi ghi tiền, từ chối yêu cầu ngoài phiên, bảng đơn cập nhật, khách tự thấy thu và hoàn, quyền thu ngân. |
| Playwright HTTP LAN | Đạt 8/8 qua `http://192.168.0.102:3114`, gồm 4 Chromium và 4 WebKit. Kiểm tra chạm qua menu, giỏ, đặt món, QR trong chế độ thử và chứng từ thanh toán. Dùng Next.js Dev và DB kiểm thử cô lập, giữ nguyên máy chủ dev hiện có. |

**Còn chờ.** Xin quyền riêng trước khi áp dụng migration Phase 8 hoặc ghi giao dịch thử Cloud. Sau đó nghiệm thu iPhone vật lý, sự kiện Realtime thật, lịch Cron và quyền với tài khoản thật. Dữ liệu kết quả Cloud và iPhone trong Phase 7 là của commit nền. payOS thuộc Phase 10.1. [Hướng dẫn nghiệm thu](docs/15_DEPLOYMENT_GUIDE.md#phase-8--nghiệm-thu-thanh-toán-và-hóa-đơn-nội-bộ)

### Kiểm tra nút thanh toán và nghiệm thu Cloud ngày 02/12/2026

- Máy chủ Next.js Dev tại `http://192.168.0.102:3000` đã nạp route ghi thanh toán Phase 8. GET chỉ đọc đến route này trả 405. Git HEAD lúc đối chiếu là `566e0e8`. Máy chủ dùng URL của dự án demo `coffee-management-system` (`sismpvfeaobawthbihoz`).
- Kiểm tra chỉ đọc lúc 03:10 cho thấy Cloud có migration đến Phase 7. RPC `phase8_customer_payment` và trường `payment` trong kết quả theo dõi chưa có. Dry-run chỉ liệt kê `20261201090900_phase8_payments.sql`, không kèm seed. Dữ liệu ảnh lịch sử khớp đơn B01 `H-…6F1D`, tạo 03:04:40, tiếp nhận 03:07:24, hạn 03:19:40, 0 khoản thanh toán. Phiên QR còn hợp lệ tại thời điểm đối chiếu. Đơn này được dùng để đối chiếu chỉ đọc.
- Thao tác nằm trên `/order?id=…` của chính đơn, trong thẻ **Trạng thái thanh toán**, ngay dưới **Món đã đặt** trên iPhone. Điều kiện mở là phiên QR của đơn hợp lệ, dữ liệu có trường `payment`, đơn `PENDING` hoặc `ACCEPTED` và trạng thái tiền `UNPAID` hoặc `FAILED`. PostgreSQL kiểm lại hạn giữ tồn khi ghi. Khi Cloud chưa trả dữ liệu cần thiết, giao diện cũ ẩn hai nút. Giao diện bổ sung thông báo **Thanh toán hiện chưa sẵn sàng** cho trường hợp đó và giữ nguyên điều kiện ghi.
- Dự án chỉ có ADMIN hoạt động. Thử phân quyền tài khoản khác trên Cloud là **BLOCKED**. Xác nhận thu tiền mặt được kiểm tra bằng dữ liệu cô lập.

| Hạng mục | Kết quả trước khi được duyệt ghi Cloud |
|---|---|
| Migration Cloud tại lúc kiểm tra | **FAIL**. Thiếu `20261201090900_phase8_payments.sql`. Đã gửi đề nghị duyệt đúng migration này. |
| Hồi quy nút và thông báo | **PASS cục bộ**. Đơn đã tiếp nhận và chưa thanh toán, mô phỏng phản hồi thiếu `payment`, hiện thông báo. Khi khôi phục dữ liệu, cả hai nút trở lại trên cùng trang. Playwright Phase 8 đạt 3/3, Chromium và WebKit qua HTTP LAN `192.168.0.102:3114` đạt 2/2 với DB cô lập. Lint, typecheck, production build và kiểm thử DB Phase 8 đạt, gồm 5 kết quả Node. |
| Nút thanh toán trên iPhone vật lý, QR thất bại rồi thử lại, phiếu duy nhất và Realtime trên Cloud | **BLOCKED**. Cần duyệt migration và đơn nghiệm thu mới tại B10. |
| Chọn tiền mặt Cloud, hoàn tiền mô phỏng kèm hủy, trả giữ và đối chiếu chứng từ Cloud | **BLOCKED**. Cần đơn nghiệm thu mới. Xác nhận tiền mặt đúng vai trò và hoàn kèm hủy đã đạt trong fixture cục bộ. |
| Cron và giữ tồn của đơn đã trả | **PASS cấu hình**. Job đang bật mỗi phút, lượt 69–71 từ 03:13 đến 03:15 đều thành công. Đơn đã trả giữ tồn qua hạn trên Cloud **BLOCKED** vì cần đơn mới. |
| Kế toán và hóa đơn | **PASS cục bộ**. Thanh toán ghi 0 xuất kho, hóa đơn và sự kiện kế toán. Tính duy nhất của hóa đơn chỉ chứng minh trên fixture đơn hoàn thành ở DB cô lập. Đối chiếu các đơn Phase 8 trên Cloud **BLOCKED**. |

Đề nghị dùng tối đa hai đơn mới tại B10. Đơn đầu dùng để kiểm tra thanh toán, Realtime và hoàn mô phỏng. Đơn thứ hai chọn tiền mặt, đối chiếu vẫn chưa thu, sau đó dùng QR trong chế độ thử để kiểm tra giữ tồn qua hạn gốc và hoàn mô phỏng khi kết thúc. Tại thời điểm ghi nhận chưa có thao tác ghi Cloud cho lượt này.

#### Nghiệm thu Cloud sau khi được duyệt

Lúc 03:19 chỉ áp dụng `20261201090900_phase8_payments.sql` vào đúng dự án demo `coffee-management-system` (`sismpvfeaobawthbihoz`). Dry-run trước khi ghi xác nhận chỉ có một migration, 0 seed và 0 mục vai trò. Kiểm tra lại xác nhận lịch sử migration, RPC ghi và dữ liệu thanh toán trong projection của đơn đã có. Dự án vẫn có 0 hồ sơ đang hoạt động ngoài ADMIN. Chrome trên laptop đã nhận xác nhận đăng ký WebSocket thật từ Supabase. B10 chưa có phiên mở hoặc đơn đang xử lý trước khi tạo phiên nghiệm thu.

- Đơn demo 1 `H-…172B` do khách tạo trên iPhone qua QR B10 lúc 03:20:15.777. Tổng 35.000 VND, hạn giữ 03:35:15.788. ADMIN tiếp nhận khoảng 03:20:51. Trên cùng URL LAN cổng 3000, Chromium và WebKit tự động đều xác minh phiên và theo dõi đơn trả HTTP 200, đúng B10, `ACCEPTED`, `UNPAID`, có trường `payment` và mở được khung QR trong chế độ thử. Kết quả tự động được ghi riêng với quan sát trên iPhone vật lý.
- iPhone Safari vật lý **PASS** mở được QR trong chế độ thử khi đơn 1 đã tiếp nhận, chưa thu và còn hạn. Sau khi chạm **Mô phỏng thất bại**, iPhone hiện **Thất bại** và chưa có xác nhận thanh toán. Cloud ghi đúng một `DEMO_QR/FAILED` 35.000 VND, audit `PAYMENT_FAILED` và 0 phiếu. Chrome nhận WebSocket `order_feed` bản 15 lúc 03:22:16.147, tự tải trạng thái `FAILED` lúc 03:22:16.726.
- iPhone xác nhận thử thành công và có đúng một xác nhận thanh toán. Cloud ghi đúng một khoản thu `DEMO_QR/CONFIRMED` và một phiếu `IN/DEMO_COLLECTION` 35.000 VND. Chrome nhận WebSocket bản 16 lúc 03:23:41.329 và tự tải `PAID` lúc 03:23:41.995. Bảng có đúng một thẻ đơn, hiện **Đã thanh toán** và **Tiền mô phỏng**. Đơn vẫn `ACCEPTED`. Trước khi hoàn, DB xác nhận 0 hóa đơn nội bộ, 0 xuất kho, 0 sự kiện kế toán.
- Người dùng báo chưa chạm được nút **Làm mới trạng thái** trong trang trên iPhone. Khi tải lại bằng nút của Safari, iPhone vẫn thấy đúng một xác nhận. DB lúc 03:26:27 xác nhận vẫn một lần lỗi, một khoản thu và một phiếu thu. Hồi quy bổ sung qua HTTP LAN với DB cô lập đạt 2/2 trên Chromium và WebKit, xác nhận chạm nút sau thanh toán phát sinh GET và vẫn đúng một xác nhận. Thao tác nút trong trang trên iPhone vật lý còn cần kiểm lại.
- ADMIN trên laptop hoàn 35.000 VND mô phỏng kèm hủy đơn 1. Cloud ghi `PAYMENT_REFUNDED` và `ACCEPTED → CANCELLED` khoảng 03:29:27, cả hai có tác nhân và lý do `[DEMO] Kết thúc nghiệm thu Phase 8`. Có đúng một phiếu `OUT/DEMO_REFUND`. Cả bảy dòng giữ chuyển sang `RELEASED`, `reserved` giảm đúng lượng từng dòng và `on_hand` của cả 16 nguyên liệu giữ nguyên.
- Đơn demo 2 `H-…5188` do iPhone tạo trên B10 lúc 03:30:56.285, tổng 35.000 VND, hạn giữ gốc 03:45:56.294. Chọn tiền mặt trên Safari vật lý **PASS**. iPhone vẫn hiện **Chưa thanh toán** và không có xác nhận. DB lúc 03:32:22 xác nhận `cash_requested_at` đã lưu, 0 khoản thanh toán, 0 phiếu và bảy dòng giữ còn `HELD`. Thử xác nhận đã nhận tiền mặt dùng DB cô lập. Phân quyền Cloud ngoài ADMIN vẫn **BLOCKED**.
- iPhone Safari xác nhận thanh toán đơn 2 bằng QR trong chế độ thử. Cloud ghi một `DEMO_QR/CONFIRMED` 35.000 VND lúc 03:33:06 và một phiếu `IN/DEMO_COLLECTION`. Đơn vận hành vẫn `PENDING`, bảy dòng giữ vẫn `HELD`, 0 hóa đơn nội bộ, 0 xuất kho và 0 sự kiện kế toán. Dùng hạn gốc 03:45:56.294 để đối chiếu lượt Cron.
- Cron giữ tồn đơn đã thanh toán **PASS**. Đối chiếu lịch sử chỉ đọc xác nhận lượt 102 chạy thành công từ 03:46:00.014 đến 03:46:00.020, là lượt đầu sau hạn gốc của đơn 2. Truy vấn sau hạn lúc 09:22:24 xác nhận đơn vẫn `PENDING`, có đúng một khoản thu và một phiếu mô phỏng, không có audit `QR_RESERVATION_EXPIRED`. Cả bảy dòng giữ và tồn của cả 16 nguyên liệu khớp mốc trước hạn. Đối chiếu dùng lịch sử Cron và dữ liệu sau hạn.

| Hạng mục nghiệm thu | Kết quả sau khi áp dụng migration |
|---|---|
| Nút thanh toán của đơn hợp lệ trên iPhone Safari | **PASS** trên iPhone vật lý. Đối chiếu thêm bằng Chromium và WebKit tự động qua LAN với dữ liệu Cloud thật. |
| QR thất bại, thử lại, phiếu duy nhất, Realtime | **PASS** trên iPhone và Cloud. Tải lại bằng Safari giữ một phiếu. Gửi lại cùng khóa đã được kiểm tra bằng fixture cục bộ. |
| Chọn tiền mặt | **PASS** trên iPhone và Cloud. Luồng xác nhận thu tiền mặt **PASS cục bộ** với dữ liệu cô lập. |
| Vai trò ngoài ADMIN | **BLOCKED trên Cloud**. Dự án chỉ có ADMIN hoạt động. |
| Hoàn mô phỏng, hủy trước pha chế và trả giữ | **PASS trên Cloud** bằng ADMIN với đơn 1. |
| Cron qua mốc giữ tồn của đơn đã trả | **PASS trên Cloud** qua lượt 102. |
| Thanh toán trước hoàn thành | **PASS trên Cloud**. Cả hai đơn có 0 hóa đơn, 0 xuất kho và 0 sự kiện kế toán. Phát hành hóa đơn của đơn hoàn thành **PASS cục bộ** trên fixture riêng. |
| Chạm nút Làm mới trạng thái trong ứng dụng | **BLOCKED trên iPhone vật lý**. Người dùng báo chưa chạm được trong lượt đó. Hồi quy tự động qua LAN đạt trên cả hai engine. |
| Hoàn đơn demo 2 sau nghiệm thu Cron | **BLOCKED**. Người vận hành báo thấy xác nhận hoàn cho đúng đơn. Truy vấn chỉ đọc trên cơ sở dữ liệu chính lúc 09:30:34 vẫn ghi `H-…5188` ở B10 là `PENDING`, 0 giao dịch hoàn đã xác nhận, 0 phiếu chi, 0 audit hủy và 7 dòng `HELD`. Phiên Chrome điều khiển trước đó không còn mở để đối chiếu trực tiếp. |

#### Điều tra chênh lệch hoàn đơn demo 2

- Đối chiếu chỉ đọc lúc 09:46:43 ngày 02/12/2026 trên dự án demo `sismpvfeaobawthbihoz`, DB `postgres` chính, xác nhận `H-…5188` ở B10 còn `PENDING`. Có một khoản `DEMO_QR/CONFIRMED` 35.000 VND, một phiếu vào `DEMO_COLLECTION` liên kết đúng khoản thu và audit `PAYMENT_CONFIRMED`. Có 0 khoản hoàn, 0 phiếu chi, 0 audit hoàn/hủy và 7 dòng `HELD`. Đối chứng `H-…172B` là `CANCELLED`, có một khoản hoàn khớp giao dịch gốc, một phiếu ra `DEMO_REFUND`, audit hoàn/hủy có lý do và 0 dòng `HELD`.
- Đã đối chiếu UUID nội bộ qua cả SDK phía máy chủ theo cấu hình ứng dụng hiện hành và truy vấn DB liên kết. Hai bên khớp cùng bản ghi. Nút hoàn gửi UUID trong đường dẫn, còn route truyền UUID đó vào `phase8_refund`. RPC khóa đơn, ghi khoản hoàn, phiếu, audit và hủy kèm trả giữ trong một giao dịch. Sau thao tác, bảng và chi tiết đơn đọc lại qua API đã xác thực. Log cục bộ còn lưu chưa có mã phản hồi POST khớp UUID. Chưa có bản ghi request/response lịch sử, hoặc bằng chứng trình duyệt lúc đó dùng đúng phiên, bản dựng và nhánh. **Chưa xác định được nguyên nhân của báo cáo Cloud cũ.**
- Tái hiện một lỗ hổng xử lý phản hồi trên bản cũ bằng fixture. RPC từ chối thật với 409, sau đó fixture chèn thêm `data` vào phản hồi lỗi. Form cũ bị đóng như đã nhận kết quả thành công. Đây là tình huống kiểm thử cục bộ, chưa có bằng chứng phản hồi Cloud cũ có cấu trúc này. Bản sửa kiểm UUID chi tiết trước khi mở thao tác, bỏ `data` của mọi phản hồi lỗi và đối chiếu chứng từ đã lưu bằng cùng client sau RPC hoàn. Hoàn kèm hủy chỉ trả thành công khi đúng đơn có `CANCELLED` và `REFUNDED`. Nếu kết quả chưa chắc chắn, giữ khóa cũ để thử lại.
- Lint, typecheck và production build đạt. Playwright Chrome Phase 8 đạt 4/4 với DB cô lập. Hồi quy mới thử sai UUID, HTTP 409, biên nhận từ RPC chưa khớp dữ liệu đã lưu và thử lại cùng khóa. `node --test tests/db/phase8.mjs` đạt 6/6, gồm đơn QR trả mô phỏng đã qua hạn giữ. Hoàn kèm hủy trên fixture đó có đúng một giao dịch hoàn, một phiếu ra liên kết khoản thu gốc, một audit hoàn, một audit hủy, 0 dòng `HELD`, và `on_hand` giữ nguyên.
- Ca phân quyền Phase 7 trong lượt chạy chung đạt. Ca reconnect Phase 7 timeout sau 30 giây ở bước chờ token WebSocket mới, cả khi chạy chung lẫn chạy riêng. Ca đã kết nối lại và tải danh sách trước assertion đó. Luồng Realtime giữ nguyên trong bản sửa và kết quả Cloud trước đây vẫn được ghi riêng ở trên.
- Kết quả QR, Realtime và Cron đã ghi ở trên được giữ nguyên. Cloud vẫn có 0 tài khoản hoạt động ngoài ADMIN. Hạng mục phân quyền đó vẫn **BLOCKED**. Chưa có lần thử hoàn hoặc ghi dữ liệu Cloud mới cho cuộc điều tra này.
- Nếu có phê duyệt thử lại, bằng chứng cần đối chiếu cho cùng một lần thao tác gồm thời điểm và mã HTTP của POST, phản hồi đã che các mã nội bộ, GET đọc lại của đúng đơn và truy vấn DB chính về khoản hoàn, phiếu, audit, giữ tồn và `on_hand`. Mục hoàn đơn Cloud `H-…5188` vẫn **BLOCKED** đến khi có bằng chứng đó.

#### Một lần hoàn đã được duyệt trên bản sửa `292aae9`

- Đúng dự án demo `sismpvfeaobawthbihoz`, đơn `H-…5188`, bàn B10. Lúc 10:43:02 ngày 02/12/2026 theo giờ Việt Nam, cơ sở dữ liệu chính ghi `PENDING`, một khoản thu QR trong chế độ thử 35.000 VND, 0 khoản hoàn, 0 phiếu chi và 7 dòng `HELD`. Git và bundle Next.js đang chạy được đối chiếu với bản sửa. Một thao tác chuẩn bị qua nút hết thời gian chờ trước khi gửi. Truy vấn sau đó xác nhận chưa có ghi nhận hoàn.
- Phiên ADMIN đã xác thực gửi **một POST duy nhất** qua API của bản sửa lúc 10:43:15.651. Phản hồi lúc 10:43:16.328 là **HTTP 200**, đúng UUID nội bộ, `REFUND`, `DEMO_QR`, `CONFIRMED`, 35.000 VND, `simulated: true`, có tham chiếu và mã phiếu. GET đọc lại trả HTTP 200 cho cùng đơn lúc 10:43:16.891, trạng thái `CANCELLED` và `REFUNDED`, một khoản hoàn và mã phiếu khớp. UUID, tham chiếu, mã phiếu và dữ liệu phiên được che.
- Đối chiếu trực tiếp cơ sở dữ liệu chính lúc 10:43:39 xác nhận **một khoản hoàn 35.000 VND** liên kết khoản thu gốc, **một phiếu chi `DEMO_REFUND`**, một audit `PAYMENT_REFUNDED` và một audit chuyển `CANCELLED` có tác nhân và lý do `[DEMO] Hoàn toàn bộ sau đối chiếu Phase 8`. Cả 7 dòng chuyển sang `RELEASED`, 0 dòng còn `HELD`, mức giảm `reserved` đúng từng dòng và `on_hand` của 16 nguyên liệu giữ nguyên. Đơn có 0 hóa đơn nội bộ, 0 xuất kho và 0 bút toán kế toán.
- Hoàn mô phỏng kèm hủy đơn này **PASS trên Cloud qua API**. Lần này xác nhận hành vi của bản sửa. Nguyên nhân của báo cáo giao diện cũ vẫn chưa có đủ bằng chứng. Phân quyền Cloud ngoài ADMIN tiếp tục **BLOCKED**.

#### Kiểm tra nút xác nhận và POST trên giao diện quản trị

- Tạo đơn QR trong chế độ thử mới trong PGlite cô lập. Mở chi tiết bằng ADMIN trên Chrome và chạm **Hoàn tiền và hủy đơn**. Khung xác nhận xuất hiện trong hộp thoại chi tiết. Thiếu lý do hoặc chưa đánh dấu xác nhận thì nút gửi bị khóa. **Quay lại** không gửi POST và dữ liệu kiểm thử giữ nguyên.
- Khi điền lý do, đánh dấu xác nhận và bấm **Xác nhận hoàn và hủy**, trình duyệt gửi đúng một POST tới `/api/admin/orders/[id]/payment` của đơn kiểm thử. Kiểm tra payload gồm khoản thu gốc, số tiền còn lại, lý do, cờ xác nhận và khóa gửi lại. API trả HTTP 200. Hộp thoại hiện **Đã hủy**, đúng một xác nhận hoàn có mã phiếu khớp phản hồi.
- Đọc PGlite sau thao tác xác nhận đúng một khoản hoàn, một phiếu chi, một audit hoàn và một audit hủy. Tất cả giữ tồn của đơn chuyển sang `RELEASED`, 0 dòng `HELD` và `on_hand` giữ nguyên. Playwright Phase 8 đạt 5/5. Lint, typecheck và production build đạt. Đây là bằng chứng qua giao diện trên dữ liệu cô lập. Lượt này không thao tác lại đơn Cloud `H-…5188`. Nguyên nhân hết thời gian chờ trên giao diện Cloud trước đó chưa được xác định.

#### Bảng chốt bằng chứng Phase 8

| Ca nghiệm thu | Môi trường | Đơn | Chứng từ hoặc giao dịch | Kết quả quan sát | Trạng thái |
|---|---|---|---|---|---|
| QR lỗi, thử lại và Realtime | iPhone Safari vật lý, Chrome, Supabase Cloud | `H-…172B` | `DEMO_QR/FAILED`, `DEMO_QR/CONFIRMED`, `IN/DEMO_COLLECTION`. Mã chứng từ chưa xác minh trong hồ sơ công bố. | Lỗi có 0 phiếu. Thử lại thu 35.000 VND mô phỏng với một phiếu. Laptop tự cập nhật qua WebSocket `order_feed` bản 15 và 16. | **PASS** |
| Hoàn và hủy đơn đầu qua giao diện | ADMIN trên laptop, Supabase Cloud | `H-…172B` | `OUT/DEMO_REFUND` 35.000 VND và audit khoảng 03:29:27. Mã phiếu chưa xác minh trong hồ sơ công bố. | Có một phiếu chi mô phỏng, 7 dòng `RELEASED` và `on_hand` giữ nguyên. | **PASS** |
| Hoàn QR kèm hủy qua API | ADMIN, Supabase Cloud (`4f85baa`) | `H-…5188` | Một khoản thu QR 35.000 VND, một khoản hoàn liên kết và một `OUT/DEMO_REFUND`. Mã đã đối chiếu và được che. | POST và GET trả 200. Có audit hoàn và hủy, 7 dòng chuyển `RELEASED`, 0 `HELD`, `on_hand` giữ nguyên. | **PASS API Cloud** |
| Nút hoàn QR và xác nhận | Chrome, Next.js và PGlite cô lập (`df11f7a`) | Fixture độc lập | Mã phiếu trong phản hồi và UI khớp. Mã fixture chưa ghi vào hồ sơ. | Quay lại gửi 0 POST. Xác nhận gửi một POST và hiện phiếu đã ghi. | **PASS UI cô lập** |
| Cron giữ tồn sau hạn của đơn đã trả | Supabase Cloud | `H-…5188` | Lượt Cron `102`, một khoản thu và một phiếu QR trong chế độ thử | Lượt đầu sau hạn 03:45:56 chạy thành công. Sau hạn còn 7 `HELD` và không có audit hết hạn, trước lượt hoàn qua API. | **PASS** |
| Chọn tiền mặt | iPhone Safari vật lý, Supabase Cloud | `H-…5188` | `cash_requested_at`, 0 giao dịch, 0 phiếu tại thời điểm chọn | Vẫn **Chưa thanh toán**. | **PASS** |
| Xác nhận thu tiền mặt | PGlite cô lập | Fixture độc lập | `CHARGE/CASH` và một `IN/CUSTOMER_ADVANCE`. Mã fixture chưa ghi vào hồ sơ. | Thu ngân có quyền xác nhận. Yêu cầu lặp trả cùng kết quả. | **PASS cô lập** |
| Ranh giới kế toán | Supabase Cloud | `H-…172B`, `H-…5188` | Phiếu thu và chi mô phỏng đã đối chiếu | Các ca thanh toán và hoàn trước pha chế có 0 hóa đơn, 0 xuất kho và 0 sự kiện kế toán. | **PASS** |
| Hóa đơn nội bộ duy nhất | PGlite cô lập | Fixture đơn hoàn thành | Một hóa đơn khớp snapshot. Mã fixture chưa ghi vào hồ sơ. | Phát hành lặp trả cùng hóa đơn, kiểm tra giá và tùy chọn lịch sử. | **PASS fixture** |
| Thử lại nút hoàn trên Cloud | Trình duyệt người vận hành, Supabase Cloud | Dùng đơn thử riêng khi thực hiện | Chưa có phản hồi POST từ lượt bấm nút | Nguyên nhân timeout cũ chưa xác định. Kết quả API Cloud và UI cô lập có bằng chứng riêng ở trên. | **PENDING · người dùng thực hiện** |
| Vai trò ngoài ADMIN | Supabase Cloud | — | — | Chưa có tài khoản hoạt động phù hợp để nghiệm thu. | **BLOCKED** |

## Giai đoạn 9 — Kho, phiếu nhập, kiểm kê và xuất pha chế

- Mở `/admin/suppliers`, `/admin/ingredients`, `/admin/recipes`, `/admin/purchases`, `/admin/stock-movements` và `/admin/inventory-report`. Tách tồn thực tế, đang giữ, khả dụng và cảnh báo thấp. Đối chiếu sổ kho và tổng `HELD` theo từng nguyên liệu.
- Migration `20261201091000_phase9_inventory.sql` bổ sung RPC theo vai trò và bảo vệ phiếu đã ghi. Dòng phiếu dùng đơn vị cơ sở. Ghi sổ khóa phiếu và nguyên liệu theo thứ tự UUID, cập nhật bình quân, thêm movement `IN` và audit. Phiếu `DEMO61-RESTOCK` được giữ nguyên với lịch sử chưa trả NCC. Kiểm kê lưu chênh lệch, lý do, tác nhân và liên kết điều chỉnh cũ khi có.
- Khi tiếp nhận đơn đã thanh toán đủ, nhân viên có thể xác nhận **Bắt đầu pha chế**. PostgreSQL đối chiếu giữ tồn với snapshot, ghi đúng một lần xuất `OUT` theo giá bình quân đã chốt và tiêu hao lượng giữ. Hoàn kèm hủy trước pha chế tiếp tục trả giữ. Hoàn thành và hủy sau pha chế chờ giao dịch kế toán Phase 10. Chi phí đã xuất dùng lại qua `coffee_private.phase9_frozen_issue_cost`.
- Quyền đã kiểm tra cục bộ theo [ma trận Phase 9](docs/12_SECURITY_REQUIREMENTS.md#quyền-kho-phase-9). Các màn hình kho chạy với Next.js production, Auth giả lập và SQL thật trong PGlite. Migration và thao tác Phase 9 trên Supabase Cloud còn chờ phê duyệt riêng. [Kế hoạch triển khai](docs/15_DEPLOYMENT_GUIDE.md#phase-9--kho-và-xuất-pha-chế)

| Kiểm tra ngày 02/12/2026 | Môi trường và kết quả thực tế |
|---|---|
| Lint, typecheck, production build | **PASS**. ESLint có 11 cảnh báo từ kỹ năng `.agents/skills/scroll-craft` ngoài phạm vi, 0 lỗi. |
| `npm run test:db` | **PASS** 24 kiểm tra nền và 38 kết quả Node trên PGlite. Có kiểm tra quyền và JWT ẩn danh, rollback khi audit lỗi, quy đổi kg/lít, giá bình quân, chặn kiểm kê dưới phần giữ, snapshot đơn, phát hành hóa đơn fixture và hồi quy hoàn trước pha chế. Giá xuất đã chốt giữ nguyên sau một lần nhập làm đổi giá bình quân. |
| `npm run test:db:concurrency` | **PASS** 3/3 kết quả Node trên PostgreSQL 17.12 cục bộ. Quan sát hai kết nối chờ khóa thực tế khi cùng ghi một phiếu và cùng xác nhận pha chế. Mỗi thao tác ghi một bộ movement và một audit. Hồi quy thanh toán tranh Cron cũng đạt. |
| Playwright Phase 7–9 | **PASS** 9/9 trên Chrome, Next.js production cục bộ. Chạy lại hai ca Phase 9 đạt 2/2. Đối chiếu hộp thoại phiếu nháp ở 390 px và danh sách công thức ở 1440 px. WAREHOUSE ghi sổ và kiểm kê, MANAGER sửa công thức và bị từ chối ghi phiếu, STAFF pha chế đơn đã trả, CASHIER bị từ chối truy cập kho và thao tác pha chế. Auth và Realtime trong fixture được giả lập. |
| Supabase Cloud Phase 9 | Đã áp dụng migration sau khi sao lưu. Cả ba ca đã duyệt **PASS**. Vai trò ngoài ADMIN còn **BLOCKED**. |

### Kiểm tra Cloud trước triển khai ngày 02/12/2026

- Bản mốc Git `770ae15`. Metadata link, hostname Supabase của ứng dụng và kết quả CLI trùng dự án demo `coffee-management-system` (`sismpvfeaobawthbihoz`). CLI ghi nhãn `production` cho cơ sở dữ liệu chính `postgres`. Truy vấn dùng `--read-only` và xác nhận `transaction_read_only=on`.
- Supabase CLI 3.5.0 chạy `db push --remote=sismpvfeaobawthbihoz --dry-run --skip-vault`. Kết quả chỉ có `20261201091000_phase9_inventory.sql`, 0 seed và 0 vai trò. Lịch sử có đến `20261201090900`. RPC ghi kho chưa có tại thời điểm kiểm tra. Danh sách bản sao lưu vật lý trống và PITR đang tắt.
- Mốc Cloud có 16/16 nguyên liệu khớp sổ kho và tổng `HELD`, toàn bộ `reserved=0`. Cà phê `CF` có 1.000 g và giá bình quân 200 VND/g. `DEMO61-RESTOCK` là `POSTED`, 653.750 VND, 11 dòng phiếu, 11 dòng `IN`, 0 phiếu chi liên kết. `DEMO-NCC` đang hoạt động. Cron mỗi phút có lượt mới nhất `succeeded`.
- B09 và B10 hoạt động, rảnh và chưa có phiên QR mở. Công thức Cà phê sữa L kèm một Thạch cà phê có giá 50.000 VND và cần 8 nguyên liệu. Cỡ S không topping có giá 35.000 VND và cần 7 nguyên liệu. Tất cả nguyên liệu của hai cấu hình đang hoạt động và đủ khả dụng. Dự án có 1 ADMIN hoạt động, 0 hồ sơ hoạt động ngoài ADMIN.
- Ca Cloud đã trình duyệt gồm một phiếu demo `PN-7916AC7F566840FA9DB1A5E390ECD11C` của `DEMO-NCC`, nhập 0,5 kg cà phê giá 400.000 VND/kg. Mã phiếu chưa tồn tại. Theo mốc hiện tại, số dự kiến sau ghi sổ là 1.500 g, giá bình quân 266,66666667 VND/g và một dòng `IN` trị giá 200.000 VND. Dự kiến mở một phiên QR mới tại B09 cho ca chặn pha chế khi chưa trả, kiểm kê dưới lượng giữ, thu mô phỏng và xuất pha chế. Mở một phiên khác tại B10 cho ca hoàn mô phỏng kèm hủy trước pha chế.

| Hạng mục | Môi trường | Trạng thái |
|---|---|---|
| Liên kết dự án, lịch sử và dry-run, đối chiếu tồn và chứng từ mở đầu | Supabase Cloud chỉ đọc | **PASS** |
| Áp dụng migration Phase 9 | Supabase Cloud | **BLOCKED**. Chờ phê duyệt. |
| Ghi sổ phiếu, giá bình quân, gửi lặp và đối chiếu chi NCC | Supabase Cloud | **BLOCKED**. Chưa được duyệt dữ liệu nghiệm thu. |
| Pha chế đơn đã trả qua giao diện và gửi lặp | Supabase Cloud | **BLOCKED**. Chưa được duyệt đơn B09. |
| Chặn pha chế đơn chưa trả và kiểm kê dưới lượng giữ | Supabase Cloud | **BLOCKED**. Chưa được duyệt đơn B09. |
| Hoàn kèm hủy trước pha chế và trả lượng giữ | Supabase Cloud | **BLOCKED**. Chưa được duyệt đơn B10. |
| Đối chiếu movement, audit, hóa đơn, doanh thu và COGS sau ca thử | Supabase Cloud | **BLOCKED**. Chưa có chứng từ Phase 9. |
| Vai trò Cloud ngoài ADMIN | Supabase Cloud | **BLOCKED**. Chưa có tài khoản hoạt động phù hợp. |
| Chạy lại các kiểm tra Phase 9 | PGlite cô lập và TypeScript cục bộ | **PASS** 6/6 kết quả Node và typecheck. |
| Điểm vào ứng dụng local | HTTP localhost | **PASS** GET đăng nhập và menu trả 200. Menu trả Cà phê sữa đang bán, cỡ S/M/L và Thạch cà phê. Route ghi kho trả 405 khi nhận GET. |

### Phase 9 sau phê duyệt ngày 02/12/2026

- **PASS sao lưu logic.** Supabase CLI không xuất được qua Docker vì Linux engine chưa sẵn sàng. Dùng `pg_dump` 18.6 trên Ubuntu WSL kết nối TLS `verify-full` đến đúng dự án demo và xác nhận `postgres` 17.12. Archive `postgres.backup` có 763.440 byte, 79 mục dữ liệu bảng. SHA-256 `993e70e9cbd29dec857c09450390d89045a6907241c60ad132b6c3ba664e006d`. `pg_restore` đọc hết archive và kiểm danh mục có các schema nghiệp vụ, Auth, Storage, Cron và lịch sử migration. Dữ liệu trích ra xác nhận CF 1.000 g, giữ 0 g và giá 200 VND/g, phiếu `DEMO61-RESTOCK` đã ghi sổ 653.750 VND. Archive lưu riêng tại `%TEMP%/hien-phase9-backup-816ed08/postgres.backup` với ACL của chủ máy, SYSTEM và nhóm Administrators. Kiểm tra archive và trích lại dữ liệu mẫu đã chạy, chưa thử khôi phục toàn bộ dự án.
- **PASS migration Cloud.** Sau khi xác minh checksum và đối chiếu lại mốc Cloud, CLI chỉ áp dụng `20261201091000_phase9_inventory.sql` vào `coffee-management-system` (`sismpvfeaobawthbihoz`), DB `postgres`. Kết quả có 0 seed và 0 vai trò, bỏ qua Vault. Kiểm tra Git ban đầu trong tiến trình nâng quyền bị từ chối do chủ sở hữu repo. Kiểm tra lại ngay sau khi áp dụng bằng `safe.directory` theo lệnh, blob migration cục bộ và tại `770ae15` khớp cùng hash `6642007e6802e785a82d3655dd4e974137c7afa4`.
- Truy vấn chỉ đọc sau áp dụng xác nhận lịch sử có `20261201091000`, RPC kho tồn tại, 16 nguyên liệu vẫn khớp sổ và lượng giữ. Cà phê `CF` trước và sau migration đều 1.000 g thực tế, 0 g giữ, bình quân 200 VND/g. `DEMO61-RESTOCK` vẫn có 11 dòng nhập, 0 phiếu chi. B09 và B10 vẫn rảnh sau migration, Cron chạy thành công.

| Ca nghiệm thu đã duyệt | Kết quả Cloud |
|---|---|
| 1. Phiếu `PN-7916AC7F566840FA9DB1A5E390ECD11C`, giá bình quân và gửi lặp | **PASS Cloud**. Chrome ADMIN gọi API qua trang nghiệm thu cục bộ. Ghi sổ và gửi lại đều HTTP 200. Sau mỗi yêu cầu, truy vấn Cloud trả cùng movement, audit, số dư và dữ liệu tài chính. |
| 2. B09, chặn pha chế khi chưa trả, chặn kiểm kê dưới lượng giữ, xuất khi đã trả và gửi lặp | **PASS Cloud**. ADMIN bấm pha chế qua giao diện thật cho `H-F67C6F2022`. Cloud có 8 dòng `CONSUMED` và 8 dòng `OUT`. Gửi lại API trả HTTP 200, trạng thái và toàn bộ chứng từ giữ nguyên. |
| 3. B10, hoàn và hủy trước pha chế, đối chiếu chứng từ và trả giữ | **PASS Cloud**. ADMIN hoàn mô phỏng 35.000 VND và hủy đơn `H-A5AD34EDAC` trước pha chế. Có một phiếu hoàn, 7 dòng `RELEASED`, 0 dòng `HELD` và tồn thực tế giữ nguyên. |
| Vai trò Cloud ngoài ADMIN | **BLOCKED**. Chỉ có một ADMIN hoạt động tại lúc đối chiếu. |

Các hạng mục còn lại của Phase 8 vẫn theo bảng nghiệm thu Phase 8.

Lượt tiếp tục đã đối chiếu checksum archive và xác nhận mã phiếu chưa tồn tại. Ca 1 ghi sổ lúc 12:03:28 ngày 02/12/2026 (giờ Việt Nam), 0,5 kg cà phê × 400.000 VND/kg quy đổi thành 500 g × 400 VND/g, tổng 200.000 VND. CF từ 1.000 lên 1.500 g, giữ 0 g, giá bình quân từ 200 lên 266,66666667 VND/g. Một movement `IN` (`054e0507-1467-4a16-b79a-897823c2c9c1`), audit nháp `e7247f05-0faf-4488-9f3e-91351ce961a0` và audit ghi sổ `293932c8-ec6f-418c-99fd-bbf1899849d7`. Sau gửi lại, số dư, thời điểm ghi và ba tham chiếu giữ nguyên. Cloud có 0 phiếu chi cho NCC gắn phiếu và 0 bản ghi chi phí cả trước và sau ca. B09 và B10 rảnh tại lần đọc sau ca 1.

Hồi quy QR cục bộ đạt 6/6 trên PGlite và 1/1 Playwright với dữ liệu cô lập. Lần mở B09 trên cổng 3000 chưa ghi phiên. Chrome báo HTTP 403 cho tài nguyên dev và WebSocket HMR thất bại. Truy vấn HTTP có header `Origin` tái hiện cùng một tệp JavaScript trả 403 từ `127.0.0.1` và 200 từ `localhost`, phù hợp danh sách origin của Next.js dev. IP LAN hiện hành là `192.168.0.103`, còn cấu hình cổng 3000 chứa `192.168.0.102`. Máy chủ dev cô lập cổng 3109 dùng Turbopack, `localhost` cho ADMIN và IP LAN hiện hành cho QR. Chrome mở được B09, xác thực phiên QR qua LAN và lưu đơn lên Cloud. Giữ nguyên máy chủ cổng 3000 và tệp cấu hình gốc.

**Hai điều kiện chặn B09 PASS Cloud.** Sau khi ADMIN tiếp nhận `H-F67C6F2022` qua giao diện nhân viên, API trả HTTP 409 `PAYMENT_REQUIRED` cho yêu cầu pha chế chưa trả. Lượt nhập số kiểm đếm 0 g trả HTTP 409 `STOCK_BELOW_RESERVED`. Sau cả hai yêu cầu, Cloud ghi `ACCEPTED`, 8 dòng `HELD`, 0 lần thanh toán, 0 xuất kho, 0 movement điều chỉnh của phép thử. Cà phê vẫn có `on_hand=1500` g, `reserved=37,5` g và bình quân 266,66666667 VND/g.

**Pha chế B09 PASS Cloud.** Đơn `H-F67C6F2022` có một Cà phê sữa L và một Thạch cà phê, giá 50.000 VND. Audit tiếp nhận `1adf8c23-9702-4769-b0d3-c624579170dc`. Một khoản `DEMO_QR/CONFIRMED` `P8-ea608ddbd20743cebe4af5cf5805afb1`, phiếu `PT-ea608ddbd20743cebe4af5cf5805afb1` và audit xác nhận `457fab44-3c6a-4321-9b45-7ed6b06a6372`. Sau trả mô phỏng, Cloud vẫn có 8 dòng `HELD` và 0 xuất kho. Lúc 12:27:33, ADMIN xác nhận xuất kho qua hộp thoại thật trên Chrome. Cloud ghi `PREPARING` và audit `f34b9da2-ff2c-428a-8e6b-b6b38d8dc7cb`. Toàn bộ lượng giữ khớp snapshot và chuyển sang `CONSUMED`. Cả tám nguyên liệu có `reserved` giảm từ lượng giữ tương ứng về 0.

| Nguyên liệu | Giữ và xuất | Tồn thực tế trước → sau | Đơn giá chốt VND/đơn vị | Giá trị xuất VND | Movement `OUT` |
|---|---:|---:|---:|---:|---|
| CF | 37,5 g | 1.500 → 1.462,5 g | 266,66666667 | 10.000 | `27ccf175-23dc-4b02-ac99-e4e16515f956` |
| CUP | 1 cái | 100 → 99 | 2.000 | 2.000 | `cbfbf50c-4597-470e-ab05-12f4b0679173` |
| DEMO61_JELLY | 25 g | 1.000 → 975 g | 75 | 1.875 | `c2ee85c8-83bc-4780-ae15-39314eae3448` |
| DEMO61_SUGAR | 7,5 g | 1.000 → 992,5 g | 30 | 225 | `308dd6fd-2886-405d-8684-38c0463fa80f` |
| DEMO61_WATER | 82,5 ml | 4.000 → 3.917,5 ml | 1 | 83 | `c07ecdd4-0c3f-4b3d-9230-d66066f96231` |
| ICE | 210 g | 3.000 → 2.790 g | 3,33333333 | 700 | `7945f410-812a-40ec-b7c2-6ad65d25d18d` |
| MILK | 45 ml | 1.000 → 955 ml | 100 | 4.500 | `dec9a734-0be6-4113-98bd-5924ac6b3480` |
| STRAW | 1 cái | 100 → 99 | 500 | 500 | `cfb1b1e1-1efd-40e2-b65b-2c07d5934ed7` |

Tổng xuất đã chốt 19.883 VND. Sau khi Chrome ADMIN gửi lại yêu cầu, phản hồi HTTP 200 vẫn là `PREPARING`. Đối chiếu Cloud xác nhận toàn bộ snapshot, tồn, lượng giữ, 8 movement, audit và khoản thu đều khớp lần đầu. Có 0 hóa đơn và 0 sự kiện kế toán, gồm doanh thu và COGS. Tổng kiểm sau B09 xác nhận 16/16 nguyên liệu khớp sổ kho và lượng `HELD`.

**Hoàn hủy B10 PASS Cloud.** Trước ca, truy vấn chỉ đọc xác nhận phiếu nhập vẫn `POSTED` với một dòng nhập 500 g và một audit ghi sổ, B09 vẫn `PREPARING` với 8 dòng xuất. IP LAN đã đổi lần nữa, nên máy chủ dev cô lập cổng 3109 được khởi động lại với `192.168.0.101`. Trang đăng nhập qua `localhost` và API menu qua IP LAN đều trả 200. Người dùng mở một phiên B10 và tạo đơn QR `H-A5AD34EDAC` lúc 15:57:34. Đơn có một Cà phê sữa S, không topping, tổng 35.000 VND và 7 dòng `HELD` khớp snapshot.

- Lúc 16:00:11, khách xác nhận một khoản `DEMO_QR/CONFIRMED` 35.000 VND `P8-5f08cdc8e54744d48cfefb184ff8c5d7`, phiếu `PT-5f08cdc8e54744d48cfefb184ff8c5d7` và audit `e2d22224-4f29-4442-b5d8-6e658cb3f846`. Sau khoản thu, Cloud vẫn ghi 7 dòng `HELD` và 0 dòng xuất. ADMIN tiếp nhận với audit `3b31c077-010a-4ed2-ab34-fb447861b62c`.
- Lúc 16:02:50, ADMIN xác nhận **Hoàn tiền và hủy đơn** trên Chrome. API thu mô phỏng và API hoàn hủy đều trả HTTP 200. Cloud ghi một khoản hoàn `P8-624de92edc48423a911322a4f3e52814` liên kết với khoản thu gốc và một phiếu `DEMO_REFUND` `PC-624de92edc48423a911322a4f3e52814`, cùng số tiền 35.000 VND. Audit hoàn `49cd54ca-64cf-43cb-a6e7-dedb36a61a8f` và audit hủy `c75e819a-40db-45d4-a35a-6871d4d39047` đều có tác nhân và lý do `[DEMO] Nghiệm thu kho Phase 9`. Trạng thái đơn là `CANCELLED`.

| Nguyên liệu | Lượng giữ trước → sau hoàn hủy | Tồn thực tế trước và sau hoàn hủy | Giá bình quân trước và sau (VND/đơn vị) |
|---|---:|---:|---:|
| CF | 25 → 0 g | 1.462,5 g | 266,66666667 |
| CUP | 1 → 0 cái | 99 cái | 2.000 |
| DEMO61_SUGAR | 5 → 0 g | 992,5 g | 30 |
| DEMO61_WATER | 55 → 0 ml | 3.917,5 ml | 1 |
| ICE | 150 → 0 g | 2.790 g | 3,33333333 |
| MILK | 30 → 0 ml | 955 ml | 100 |
| STRAW | 1 → 0 cái | 99 cái | 500 |

Cả 7 dòng chuyển sang `RELEASED`. Số lượng snapshot và giá bình quân giữ nguyên. B10 có 0 dòng xuất, 0 hóa đơn và 0 sự kiện kế toán, gồm doanh thu và COGS. Tổng kiểm cuối xác nhận 16/16 nguyên liệu khớp giữa sổ kho, tồn và lượng giữ. B09 vẫn `PREPARING`. Dự án demo vẫn có 0 tài khoản hoạt động ngoài ADMIN.

## Giai đoạn 10 — Kế toán, báo cáo và đối soát

Đã triển khai trên mốc Cloud Phase 9 `87ea45f`. Migration mới `20261201091100_phase10_accounting.sql` nối bước hoàn thành với hóa đơn nội bộ, doanh thu, giá vốn và audit trong cùng giao dịch. Giá vốn lấy từ các dòng xuất đã chốt khi pha chế. Giao dịch hoàn thành giữ nguyên tồn, giữ tồn và phiếu thu. Hoàn sau hoàn thành phát hành điều chỉnh doanh thu. Hoàn và hủy sau pha chế ghi hao tổn. Hoàn và hủy trước pha chế tiếp tục trả giữ.

Các trang hóa đơn, phiếu thu, phiếu chi, chi phí, doanh thu, giá vốn và lợi nhuận đã nối dữ liệu theo quyền. Báo cáo tách dòng tiền khỏi doanh thu, tách dữ liệu mô phỏng khỏi thực tế, dùng ngày Việt Nam và xuất CSV theo chứng từ nguồn. Ghi nhận chi phí và ghi phiếu chi là hai thao tác riêng. Phiếu chi NCC liên kết phiếu nhập đã ghi sổ.

| Ca nghiệm thu | Môi trường | Kết quả |
|---|---|---|
| Fixture tương đương B09, trước hoàn thành | PGlite cô lập | **PASS**. Đơn 50.000 VND có một phiếu thu mô phỏng, tám dòng `OUT` tổng 19.883 VND, 0 hóa đơn, 0 doanh thu và 0 COGS. |
| Hoàn thành, đổi giá hiện hành và gửi lại | PGlite cô lập | **PASS**. Một hóa đơn 50.000 VND, doanh thu 50.000 VND, COGS 19.883 VND, lãi gộp 30.117 VND và một audit hoàn thành. Giữ món, size L, topping và giá lúc đặt. Không tăng số phiếu thu, dữ liệu kho hay số dòng xuất. Lỗi audit làm rollback toàn bộ lần hoàn thành. |
| Gửi đồng thời từ hai kết nối | PostgreSQL 17.12 loopback | **PASS**. Kết nối thứ hai chờ khóa. Cả hai nhận `COMPLETED`. Chỉ có một hóa đơn, hai sự kiện kế toán và một audit hoàn thành. Số chứng từ thu và xuất giữ nguyên. |
| Hoàn tiền và phân loại hao tổn | PGlite cô lập | **PASS**. Hoàn sau hoàn thành tạo phiếu chi và điều chỉnh, giữ hóa đơn gốc và COGS. Hủy sau pha chế ghi `WASTE`, giữ các dòng `CONSUMED`. Hoàn trước pha chế chuyển giữ sang `RELEASED`, giữ `on_hand`. Đã kiểm tra trần hoàn, gửi lặp và rollback khi audit lỗi. |
| Dòng tiền, chi phí, quyền và chốt ngày | PGlite cô lập | **PASS**. Tiền mô phỏng tách khỏi tiền thực tế. Chi phí và ngày chi độc lập. Chi NCC có phiếu nhập liên kết và không tạo chi phí. `DEMO61-RESTOCK` của fixture vẫn chưa trả. Đối chiếu hai biên 00:00, phân trang, CSV và từ chối vai trò sai phạm vi. |
| Thao tác hoàn thành, hóa đơn, hoàn tiền, chi phí/phiếu chi và CSV | Chrome và WebKit, Next.js production cục bộ | **PASS**. Nghiệp vụ chạy SQL trong PGlite. Supabase Auth/HTTP dùng fixture. Các ca Realtime hồi quy dùng tín hiệu mô phỏng. Đã xem báo cáo ở 1.440 px và 390 px, kiểm tra ô ngày và cột số tiền. |
| Migration và nghiệm thu đơn mới, báo cáo, đối soát trên Supabase Cloud và iPhone vật lý | Dự án demo `sismpvfeaobawthbihoz` | Xem kết quả nghiệm thu Cloud bên dưới. |
| Vai trò Cloud ngoài ADMIN | Supabase Cloud | **BLOCKED**. Chưa có tài khoản Cloud phù hợp cho các ca kiểm thử. Quyền vai trò đã kiểm cục bộ. |

Kiểm tra trên Windows đạt `lint`, `typecheck`, production build, 24 kiểm tra nền cộng 43 kết quả Node của `test:db`, 4/4 kết quả `test:db:concurrency` và 11/11 ca Chrome Phase 7–10. Sau chỉnh bố cục, chạy lại Phase 10 đạt 2/2 trên Chrome và 2/2 trên WebKit. WebKit chạy qua HTTPS loopback do bản production dùng cookie Secure. Lint có 11 cảnh báo trong kỹ năng cục bộ ngoài mã dự án. [Kế hoạch nghiệm thu Cloud](docs/15_DEPLOYMENT_GUIDE.md#phase-10--kế-toán-và-đối-soát)

### Nghiệm thu Cloud Phase 10 ngày 02/12/2026

- **PASS sao lưu logic.** Xuất `postgres` 17.12 của dự án `coffee-management-system` (`sismpvfeaobawthbihoz`) qua TLS `verify-full`. Archive tạo lúc **16:58:08 giờ Việt Nam**, 830.337 byte và 80 mục dữ liệu bảng. SHA-256 `3c1ba19f5396e3cd32705c41bc8de02e153f1d654d22df2006915e50f3be4188`. `pg_restore` đọc hết archive, kiểm danh mục và trích lại hai đơn Phase 9. Archive lưu có giới hạn quyền tại `%TEMP%/hien-phase10-backup-6d408d9c/postgres.backup`. Chưa thực hiện thử khôi phục toàn bộ.
- **PASS migration.** Sau sao lưu, đối chiếu lại đích và dry-run ghi nhận đúng một tệp `20261201091100_phase10_accounting.sql`, 0 seed, 0 vai trò và bỏ qua Vault. CLI áp dụng một lần. Truy vấn chỉ đọc xác nhận lịch sử mới là `20261201091100` và RPC báo cáo tồn tại. Dữ liệu đơn, dòng món, giữ tồn, xuất kho, thanh toán, phiếu, audit và sự kiện của `H-F67C6F2022` và `H-A5AD34EDAC` khớp trước và sau migration.
- **PASS truy cập LAN.** Bản `a05a033` chạy trong thư mục tạm. Trang đăng nhập trên `localhost:3114` và API thực đơn trên `192.168.0.101:3114` trả HTTP 200. Các máy chủ ở cổng 3000 và 3109 tiếp tục chạy.
- **PASS mở phiên B08.** ADMIN mở phiên từ trang quản lý QR. Cloud xác nhận đúng một phiên mới, mở lúc 17:02:49 và hết hạn lúc 21:02:49 giờ Việt Nam. Có 0 đơn tại lần đối chiếu ngay sau khi mở. Mã QR dùng origin LAN của bản nghiệm thu.

| Ca Cloud | Kết quả |
|---|---|
| A · iPhone Safari, đơn 50.000 VND và hoàn thành | **PASS**. `H-38ACD82E76` đủ 8 dòng xuất tổng 19.883 VND. Có 0 hóa đơn và 0 sự kiện kế toán ở `SERVED`. Sau hoàn thành có đúng 1 hóa đơn `HD-H-38ACD82E76`, doanh thu 50.000 VND, COGS 19.883 VND và lãi gộp 30.117 VND. iPhone xác nhận hóa đơn. Gửi lại không phát sinh chứng từ. |
| B · Đơn riêng 35.000 VND và hoàn 5.000 VND sau hoàn thành | **PASS theo xác nhận người dùng**. **Chưa xác minh trên Cloud**. Mã đơn, hóa đơn gốc, giao dịch hoàn, phiếu chi và điều chỉnh doanh thu đều chưa tìm thấy. |
| C · Đơn riêng 35.000 VND, hoàn hết và hủy sau pha chế | **PASS theo xác nhận người dùng**. **Chưa xác minh trên Cloud**. Mã đơn, giao dịch hoàn, phiếu chi, audit hủy, bút toán hao tổn và giá trị xuất đã chốt đều chưa tìm thấy. |
| D · Đối chiếu báo cáo và CSV | Chuyển sang Phase 11. Giữ riêng kết quả Cloud có chứng từ và xác nhận của người dùng. |
| Vai trò Cloud ngoài ADMIN | **BLOCKED**. Kiểm tra trước nghiệm thu chỉ thấy một ADMIN hoạt động. |

Ca A được gửi từ iPhone Safari lúc 17:04:31. Cloud lưu đúng một Cà phê sữa L, một Thạch cà phê và 8 dòng `HELD`. Khoản QR trong chế độ thử `P8-130208e568c24d7f9ff6304ecc77e4a1` liên kết phiếu `PT-130208e568c24d7f9ff6304ecc77e4a1` trị giá 50.000 VND. ADMIN dùng bảng đơn để tiếp nhận, pha chế, phục vụ và hoàn thành. Mốc `SERVED` lúc 17:10:02 có audit `c3e71eb8-80c3-4c11-b31f-1fae34ed7369`. Lúc 17:11:34, Cloud ghi `COMPLETED`, audit `6445d06f-3011-41d9-b0c0-95885c2a704b`, sự kiện doanh thu `9719e856-ef27-4e74-b19a-84de53a2446d` và COGS `3e2c2b22-eedb-40a7-9e6f-4d9acb3910f7`. Phiếu thu, 8 dòng xuất, số dư nguyên liệu và các dòng `CONSUMED` khớp ảnh chụp dữ liệu tại `SERVED`.

Trên iPhone, người thử xác nhận lịch sử hoàn thành, mục **Hoàn thành** in đậm và hóa đơn `HD-H-38ACD82E76` tổng 50.000 VND. Mã giao diện vẽ vòng tròn cho bước hiện tại, nên bước cuối vẫn có vòng tròn. Trang kiểm thử cô lập gửi lại đúng một POST bằng phiên ADMIN và nhận HTTP 200 `COMPLETED`. Truy vấn sau gửi lại khớp toàn bộ chứng từ, audit và số dư nguyên liệu của lần ghi đầu tiên.

Khi chốt Phase 10, người dùng xác nhận B và C đã đạt. Kết quả đọc trên `postgres` của ref `sismpvfeaobawthbihoz` với `transaction_read_only=on` chỉ trả đơn A cho toàn bộ lịch sử B08. Mở rộng tìm kiếm tới các bàn khác theo số tiền, mốc chạy và lý do `P10-B` hoặc `P10-C` cũng không thấy khoản hoàn phù hợp. Đây là chênh lệch giữa xác nhận và dữ liệu tìm được trên dự án đã kiểm tra. Không tạo, gửi lại hay đóng phiên QR trong lượt đối chiếu này.

## Giai đoạn 11 — Tích hợp và bảo mật

### Đối soát Cloud chuyển tiếp từ Phase 10

| Ca | Kết quả | Bằng chứng |
|---|---|---|
| D · Báo cáo và CSV riêng đơn A | **PASS** | Trình duyệt Chrome với phiên ADMIN gọi API báo cáo Cloud qua bản preview cục bộ. CSV lợi nhuận ở phạm vi mô phỏng ngày Việt Nam 02/12/2026 có đúng 3 dòng của `H-38ACD82E76`. Thu mô phỏng 50.000 VND khớp phiếu `PT-130208e568c24d7f9ff6304ecc77e4a1`. Doanh thu 50.000 VND và COGS 19.883 VND khớp `HD-H-38ACD82E76` và các sự kiện ghi sổ. CSV doanh thu, giá vốn và JSON khớp nguồn. Đơn không có giảm trừ, hao tổn hoặc hoàn tiền và đóng góp 0 VND vào dòng tiền thực tế. Không có dòng của đơn trong bộ lọc ngày 01/12 hoặc 03/12. |
| D · Tổng của đủ ba đơn | **BLOCKED** | Chưa xác minh được mã đơn và chứng từ B, C trên Cloud. Không cộng các đơn lịch sử khác vào nhóm nghiệm thu. Tổng mô phỏng toàn ngày 205.000 VND thu, 105.000 VND hoàn và 100.000 VND thu ròng khớp sổ phiếu của ngày, gồm các đơn ngoài nhóm. |
| Phân quyền Cloud ngoài ADMIN | **BLOCKED** | Truy vấn chỉ đọc xác nhận có một ADMIN hoạt động. Không có tài khoản hoạt động với vai trò khác để nghiệm thu trên Cloud. |

### Kiểm thử tích hợp và bảo mật cục bộ

| Hạng mục | Kết quả | Lệnh và môi trường |
|---|---|---|
| Lint, kiểm tra kiểu và build production | **PASS** | `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build` trên Windows. ESLint có 11 cảnh báo trong kỹ năng cục bộ ngoài mã dự án và 0 lỗi. Build dùng Supabase fixture trên loopback. Quét `.next/static` xác nhận chuỗi khóa máy chủ của fixture vắng mặt trong bundle công khai. Tệp `.env.local` được Git bỏ qua. |
| Toàn bộ hồi quy trình duyệt production | **PASS** | Lượt cuối `npm.cmd run test:e2e -- --output=test-results/phase11-chrome-final` với `PLAYWRIGHT_CHANNEL=chrome` đạt **47/47**. Dữ liệu chạy trong PGlite, Supabase Auth và HTTP dùng fixture. |
| QR, tùy chỉnh, giỏ, đặt món và Realtime | **PASS** | Chrome production với `phase6.spec.ts`, `phase7.spec.ts` và bộ LAN 8/8 ở `192.168.0.101:3115`. LAN chạy `npx.cmd playwright test --config playwright.lan.config.ts` trên bản sao cục bộ, với `PLAYWRIGHT_LAN_PORT=3115`. Đã kiểm tra 4 lượt Chromium và 4 lượt WebKit, gồm thao tác chạm, khôi phục khi gián đoạn và chặn tài nguyên dev từ origin lạ. Realtime trong Playwright dùng tín hiệu giả lập để kiểm tra reconnect và chống nạp trùng. |
| Giữ tồn, thanh toán, xuất, phục vụ, hóa đơn và kế toán | **PASS** | `npm.cmd run test:db` đạt 24 kiểm tra nền và 43 kết quả Node trên PGlite. `phase10.spec.ts` kiểm tra hóa đơn gốc, thu tiền mô phỏng, điều chỉnh và CSV. `npm.cmd run test:db:concurrency` đạt 4/4 trên PostgreSQL 17.12 loopback với hai kết nối độc lập. Các ca tranh giữ tồn, gửi lặp, thanh toán tranh Cron, ghi nhập kho, xuất pha chế và hoàn thành đều giữ đúng số dòng kho và chứng từ. |
| Nhánh lỗi và hoàn/hủy | **PASS** | SQL và trình duyệt trên dữ liệu cô lập kiểm tra QR sai hoặc hết hạn, thiếu tồn, thanh toán thất bại và gửi lại, timeout rồi khôi phục, hết hạn đơn chưa trả và bảo toàn đơn đã trả. Hoàn trước pha chế giải phóng giữ tồn, hủy sau pha chế ghi hao tổn, và hoàn sau hoàn thành tạo điều chỉnh giữ nguyên hóa đơn gốc. |
| Quyền UI, API, RPC và RLS | **PASS cục bộ** | `auth.spec.ts`, `phase4.spec.ts` đến `phase10.spec.ts` và các ca PostgreSQL có tài khoản theo vai trò. Kiểm tra khách bị từ chối ở phiên khác, STAFF trong phạm vi thao tác, CASHIER bị từ chối hoàn tất đơn, kho bị từ chối ở bảng đơn và quyền báo cáo kế toán. |
| Cookie production và phiên hết hạn | **PASS cục bộ** | WebKit HTTPS loopback đạt 12/12 cho `auth.spec.ts` và `phase10.spec.ts`. Kiểm header `Set-Cookie` cho `SameSite=Lax`, kiểm cookie `Secure`, `HttpOnly`, đường dẫn, thời hạn QR, làm mới và kết thúc phiên nhân viên. Ca lỗi kiểm tra phản hồi thiếu phiên, origin sai và thông báo khi dịch vụ phiên gián đoạn. |

**Sửa hồi quy.** Bước cuối trong tiến độ nay hiện dấu tích khi đơn thực sự `COMPLETED`. Test nhìn thấy vòng tròn trước khi hoàn thành và dấu tích sau khi hóa đơn xuất hiện. Vòng tròn ghi nhận trên iPhone vật lý ở Phase 10 thuộc bản trước sửa. Chưa chạy lại bản sửa trên iPhone vật lý. Đã thu hẹp bộ chọn bàn B09 trong Playwright để bỏ qua nội dung ẩn lúc trang stream. WebKit Windows trả metadata `SameSite=None` ở lượt đầu. Kiểm tra lại bằng header của máy chủ xác nhận `SameSite=Lax` cho cả cookie nhân viên và phiên bàn.

## Giai đoạn 12 — Kiểm tra trước khi phát hành và chuẩn bị bảo vệ

Kiểm tra ngày 02/12/2026 trên nhánh `main`, mốc Phase 11 `6ce1544`. Kịch bản bảo vệ đi từ QR trên iPhone Safari đến chứng từ nguồn trong CSV. Danh sách ảnh Phần 3 ghi riêng ảnh fixture có thể dùng lại và ảnh cần chụp trên HTTPS. Phần 2 giữ phân tích Use Case, Activity, Sequence và ERD bằng văn bản. Hướng dẫn vẽ thủ công thuộc tài liệu riêng. [Cấu hình phát hành](docs/15_DEPLOYMENT_GUIDE.md#phase-12--kiểm-tra-trước-khi-phát-hành) · [Đề cương và danh sách ảnh](docs/16_ACADEMIC_REPORT.md)

| Hạng mục | Trạng thái | Kết quả thực tế |
|---|---|---|
| Đích Supabase và migration | **PASS chỉ đọc** | URL Supabase cục bộ và metadata CLI khớp `coffee-management-system` (`sismpvfeaobawthbihoz`). Cloud trả DB `postgres` và `transaction_read_only=on`. Đủ 12 phiên bản migration từ `20261201090000` đến `20261201091100`, khớp thư mục migration. `order_feed` thuộc publication `supabase_realtime`. Cron `hien-phase6-release-expired-orders` hoạt động mỗi phút, lần thành công mới nhất lúc truy vấn là 18:00 giờ Việt Nam. |
| Build production và ranh giới khóa máy chủ | **PASS cục bộ** | Node `24.16.0`, Next.js `16.4.6`. `npm.cmd run lint` có 0 lỗi và 11 cảnh báo trong `.agents/`. `npm.cmd run typecheck` và `npm.cmd run build` đạt. Build dùng Supabase fixture loopback. Tìm chuỗi khóa máy chủ của fixture trong `.next/static` không thấy. `.env.local` được Git bỏ qua. |
| Kiểm thử DB và trình duyệt cục bộ | **PASS cục bộ** | `npm.cmd run test:db` đạt 24 kiểm tra nền và 43 kết quả Node trên PGlite. `npm.cmd run test:e2e -- phase5.spec.ts phase10.spec.ts --output=test-results/phase12-preflight` đạt 7/7 trong Chrome với ứng dụng production và Supabase fixture. Kiểm tra QR phát đúng origin HTTPS cấu hình, khách xem thực đơn trong phiên độc lập, hóa đơn và CSV. Máy chủ fixture trên cổng 3113 cần dừng riêng sau khi các ca đã chạy xong. Lệnh Playwright kết thúc mã 0. |
| GitHub, Vercel và menu khách qua HTTPS | **BLOCKED** | Git chưa có remote. Workspace chưa có liên kết Vercel hoặc URL deployment đã xác minh. `NEXT_PUBLIC_APP_URL` trong `.env.local` là origin HTTP LAN. Đề xuất GitHub riêng tư `<owner>/coffee-management-system`, nhánh production `main`, project Vercel `coffee-management-system` và origin dự kiến `https://coffee-management-system.vercel.app` nếu được cấp. Cần xác nhận owner, team/project và domain. Chưa kiểm tra HTTPS trên iPhone. |
| Cloud A và báo cáo/CSV của A | **PASS đã ghi nhận** | iPhone Safari thật qua LAN và Supabase Cloud. `H-38ACD82E76`, `HD-H-38ACD82E76`, doanh thu 50.000 VND, 8 dòng xuất với COGS 19.883 VND, lãi gộp 30.117 VND. Báo cáo và CSV ngày Việt Nam 02/12/2026 khớp ba dòng chứng từ nguồn của riêng A. Khoản QR trong chế độ thử đóng góp 0 VND vào tiền thực tế. |
| Cloud B, C và đối chiếu đủ A/B/C | **B/C PASS theo người dùng**. **BLOCKED đối chiếu đủ ba đơn** | Tham chiếu Cloud của B và C còn chờ xác minh. Giữ nguyên kết quả và phạm vi đối soát ở Phase 11. |
| Phân quyền Cloud ngoài ADMIN | **BLOCKED** | Truy vấn chỉ đọc lần này vẫn trả 0 tài khoản đang hoạt động ngoài ADMIN. Giữ kết quả quyền cục bộ riêng. |
| Dấu tích **Hoàn thành** trên iPhone vật lý | **PENDING** | Đã kiểm tra bản sửa `6ce1544` bằng Chrome và WebKit cục bộ ở Phase 11. Chờ kiểm lại trên iPhone Safari thật. |

Kiểm tra Phase 12 dừng trước phát hành. Cloud chỉ được truy vấn đọc. Các bước triển khai ứng dụng dùng dữ liệu và migration sẵn có, còn phiên QR và đơn diễn tập cần được duyệt riêng. Giữ nguyên `supabase/bootstrap_first_admin.sql` và các chỉnh sửa cục bộ của nhóm.

### Kiểm tra trước khi đẩy nhánh phát hành

| Hạng mục | Trạng thái | Kết quả |
|---|---|---|
| Lịch sử `main` tại `ebcd76d` | **PASS kiểm tra cục bộ** | Quét 29 commit, 504 blob và 251 đường dẫn lịch sử. Không thấy khóa máy chủ đang cấu hình, bản sao lưu PostgreSQL hay tệp môi trường và tệp đầu ra ngoài phạm vi trong phần lịch sử quét được. Ba cảnh báo khớp khóa fixture Playwright trỏ dịch vụ cục bộ. Bản bootstrap trong Git dùng UUID giữ chỗ. Bản chỉnh riêng trong working tree được giữ nguyên. |
| Supabase demo và hồ sơ đối chiếu | **PASS chỉ đọc** | Đã xác nhận `sismpvfeaobawthbihoz`, DB `postgres`, migration mới nhất `20261201091100`. Vai trò `anon` có quyền gọi RPC đọc thực đơn. Đơn `H-38ACD82E76` vẫn `COMPLETED` và có hóa đơn `HD-H-38ACD82E76`. |
| GitHub và Vercel | **PASS** | Người dùng cung cấp kho thật và duyệt chuyển kho trống sang Private. GitHub xác nhận `daicahai852005-bot` có quyền quản trị và đẩy mã vào kho `coffee-management-system`. Tài khoản Vercel `daicahai852005-8163` có quyền Owner trên `haideptrai2`. Team chưa có project trùng tên. Đã tạo đúng project, đẩy `main` và xác minh kết nối GitHub cùng nhánh production. |

### Phát hành Vercel và kiểm tra HTTPS ngày 02/12/2026

- **PASS phát hành.** [Hiên Cà Phê trên Vercel](https://coffee-management-system-sigma.vercel.app) đang phục vụ commit `aabb3cb647a1d42491fe5882513b934ac3a39104` từ `main`. Vercel xác nhận deployment `dpl_GP7KQ5vW2cWq5iDRFtZjyRjAnCNG` ở trạng thái `READY` và alias Production đã gắn. Build Next.js 16.4.6 thành công trên cấu hình Node.js 24.x.
- **PASS cấu hình.** Trước khi build, Production có `NEXT_PUBLIC_APP_URL` bằng origin HTTPS thực tế và URL Supabase thuộc ref `sismpvfeaobawthbihoz`. `SUPABASE_SECRET_KEY` được lưu ở loại Secret của Vercel. Kiểm tra HTML, phản hồi menu và 13 tệp JavaScript công khai đã tải không phát hiện giá trị khóa máy chủ hoặc mẫu khóa Supabase Secret.
- **PASS truy cập HTTPS.** `/menu` và `/api/menu` trả HTTP 200 khi chưa đăng nhập, có bốn món và dữ liệu kích cỡ. `/admin/orders` điều hướng qua trang đăng nhập bằng phản hồi stream của Next.js. `/api/admin/orders` và `/api/auth/session` trả HTTP 401 khi không có phiên. QR bàn không hợp lệ trả HTTP 303 về màn hình thông báo trên thực đơn.
- **PASS Safari trên iPhone vật lý.** Người dùng quét QR trỏ thẳng đến `/menu` trên host HTTPS đã cấp và xác nhận mở được thực đơn công khai khi chưa đăng nhập nhân viên. Khi mở `/admin/orders` trong phiên kiểm tra, Safari hiện trang đăng nhập nhân viên và chưa hiện bảng đơn. QR công khai này dùng để nghiệm thu truy cập menu, chưa xác nhận phiên bàn cụ thể. Dấu tích hoàn thành trên iPhone vẫn chờ kiểm tra riêng.
- **Phạm vi dữ liệu.** Supabase chỉ được kiểm tra đọc. Dùng lại schema, dữ liệu demo và hồ sơ đối chiếu A. Lần phát hành dùng thanh toán mô phỏng và không phát sinh phiên bàn, đơn, giao dịch thanh toán hay migration mới.

## Giai đoạn 10.1 — Chưa bắt đầu

Thanh toán thật qua payOS nằm ngoài phạm vi Phase 12.

## Giả định cần nhóm rà soát
Một quán, không thuế trong demo, giá bình quân di động, giữ tồn khi đặt và xuất khi pha chế, phân loại giá vốn lúc hoàn thành, tiền thu trước là khoản nhận trước, không dùng tiền thật. Đây là thiết kế nội bộ bổ sung, không phải yêu cầu pháp lý của giảng viên.
