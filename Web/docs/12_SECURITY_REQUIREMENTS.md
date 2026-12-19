# 12. Bảo mật phòng vệ
| Vai trò | Quyền |
|---|---|
| Khách | menu, tạo đơn và xem đơn/hóa đơn của phiên mình |
| Admin | nhân viên, quyền, cấu hình và quản trị, quản lý thực đơn, bàn và phiên QR |
| Quản lý | menu, bàn, đơn, phê duyệt, báo cáo |
| Nhân viên bán hàng/pha chế | POS, đọc đơn phù hợp, chuyển trạng thái được phép |
| Thu ngân | xác nhận thanh toán, hóa đơn, hoàn tiền nếu cấp quyền |
| Kho | NCC, nguyên liệu, recipe, nhập/xuất/kiểm kê |
| Kế toán | thu chi, chứng từ, báo cáo |
Mặc định deny; kiểm quyền server từng thao tác và RLS từng bảng, không chỉ ẩn nút. Supabase Auth; profile active và role tin cậy server, không cho client tự sửa. Cookie Secure/HttpOnly/SameSite phù hợp; CSRF protection cho mutation cookie; giới hạn tần suất đặt đơn/resolve, validate schema, giới hạn chiều dài ghi chú, escape text. Không lộ token, log PII hoặc secret; HTTPS; env.example chỉ placeholder; service role chỉ server khi thật sự cần. Realtime subscription giới hạn quyền. Backup và restore thử trên dữ liệu demo. Audit thao tác trạng thái, hoàn tiền, nhập/xuất và quyền.

## Quyền đọc đã triển khai trong Phase 3

| Vai trò | Phạm vi dữ liệu |
|---|---|
| ADMIN | Danh sách hồ sơ nhân viên, kể cả hồ sơ đã khóa, và nhật ký audit |
| MANAGER | Bàn, thông tin vận hành phiên bàn, menu, công thức, đơn và dòng đơn, thanh toán, hóa đơn và dữ liệu báo cáo tài chính |
| STAFF | Bàn và món đang hoạt động, hàng đợi đơn đang xử lý của quán và lịch sử POS do chính nhân viên tạo |
| CASHIER | Bàn và món đang hoạt động, đơn, dòng đơn, thanh toán, hóa đơn và điều chỉnh hóa đơn |
| WAREHOUSE | Món và tùy chọn làm dữ liệu tham chiếu cho công thức, NCC, nguyên liệu, công thức, lượng giữ và xuất theo đơn, phiếu nhập và biến động kho |
| ACCOUNTANT | Thu chi, kế toán, thanh toán, hóa đơn và điều chỉnh, dòng đơn đã hoàn thành và phiếu nhập đã ghi sổ |

Mọi nhân viên hoạt động được đọc hồ sơ của mình. ADMIN có quyền riêng cho quản trị nhân viên. Các cột `token_hash`, `idempotency_key` và `request_hash` chỉ dành cho xử lý phía server có đặc quyền. Vai trò khách `anon` chưa có quyền đọc trực tiếp 28 bảng nghiệp vụ. Luồng QR về sau sẽ xác thực phiên bàn qua API và khách dùng luồng đó mà không cần tài khoản.

Phase 3 chỉ cấp quyền đọc qua Data API. Việc gán vai trò, kích hoạt hoặc khóa hồ sơ được thực hiện bởi người vận hành Supabase có quyền quản trị DB. Trigger ghi audit trạng thái và vai trò cũ/mới, bỏ qua email và mật khẩu. Tài khoản cũ giữ trạng thái hiện tại. Hồ sơ mới mặc định chưa hoạt động nếu người vận hành không chỉ định trạng thái.

Ứng dụng xác minh phiên bằng `auth.getUser()` rồi đọc vai trò và trạng thái trực tiếp từ `profiles` ở mỗi lần kiểm tra. Quyền SQL cũng đọc `profiles` thay vì tin vai trò trong JWT metadata. Cookie phiên có `HttpOnly`, `SameSite=Lax` và `Secure` trong production. Server Actions xác minh `Origin` cho đăng nhập và đăng xuất. Phiên đã đăng xuất bị xóa trên trình duyệt và refresh token của phiên hiện tại được yêu cầu thu hồi. Access JWT đã phát hành vẫn có thể được Supabase Data API chấp nhận đến khi hết hạn. Khi khóa hồ sơ, RLS từ chối quyền đọc ngay ở yêu cầu kế tiếp. [Tài liệu Supabase Auth](https://supabase.com/docs/reference/javascript/auth-signout)

## Quyền quản lý Phase 5

Sidebar, trang quản trị và Server Actions dùng cùng danh sách vai trò `ADMIN` và `MANAGER` cho danh mục, đồ uống, kích cỡ, topping, bàn và phiên QR. PostgreSQL kiểm tra hồ sơ hoạt động cho từng RPC. Chính sách Storage cho hai vai trò tải ảnh WebP vào bucket `menu-images` với khóa hợp lệ.

Quyền bổ sung của `ADMIN` đi qua các RPC Phase 5 với đầu ra giới hạn. Các chính sách đọc bảng trực tiếp trong bảng Phase 3 vẫn áp dụng. Không cấp quyền ghi trực tiếp bảng, đọc `token_hash` hoặc truy cập thêm vào kho, công thức, đơn hàng hay tài chính. Các vai trò còn lại giữ phạm vi đọc hiện có. Phiên thiếu hồ sơ hoạt động bị từ chối dù có JWT.
## Phạm vi đơn hàng và Realtime ở Phase 7

| Vai trò hoạt động | Bảng đơn, chi tiết và tín hiệu | Thay đổi trạng thái |
|---|---|---|
| ADMIN, MANAGER | Đơn vận hành và lịch sử | Tiếp nhận, hủy đủ điều kiện |
| STAFF | Đơn chưa kết thúc và đơn POS lịch sử do chính nhân viên tạo | Tiếp nhận, hủy trong phạm vi |
| CASHIER | Đơn và trạng thái thanh toán để phục vụ nghiệp vụ thu ngân | Chỉ đọc |
| WAREHOUSE, ACCOUNTANT | Các quyền theo phân hệ hiện có | Không cấp |

Quyền đọc trực tiếp các bảng nghiệp vụ của Phase 3 được giữ theo phân hệ. Quyền mới cho ADMIN ở RPC giới hạn trường trả về. Feed dùng RLS đọc trên một hàng phiên bản, chỉ cho bốn vai trò được dùng bảng đơn. Order API xác thực cookie và trạng thái hồ sơ trên từng yêu cầu. Realtime lấy access JWT đã xác minh từ máy chủ khi kết nối và heartbeat, giữ trong bộ nhớ, đóng đăng ký khi rời bảng hoặc phiên mất quyền. Máy chủ đọc refresh token từ cookie HttpOnly, còn service key nằm trong cấu hình riêng của máy chủ. Khách chỉ đọc đơn theo phiên QR. [Supabase Postgres Changes](https://supabase.com/docs/guides/realtime/postgres-changes)

## Quyền thanh toán Phase 8

Khách phải có cookie đúng phiên QR còn hoạt động để chọn tiền mặt, chạy QR trong chế độ thử hoặc đọc chứng từ của đơn. Server kiểm Origin ở mỗi yêu cầu ghi. RPC khách chỉ cấp thực thi cho service role của ứng dụng và đối chiếu phiên trong PostgreSQL. Nhân viên dùng phiên Supabase Auth của chính mình. API và PostgreSQL đều kiểm hồ sơ hoạt động.

ADMIN, MANAGER và CASHIER có thể xác nhận thu và hoàn một phần trước pha chế. Chỉ ADMIN và MANAGER kết hợp hoàn hết số dư với hủy đơn. STAFF giữ quyền vận hành đơn và thấy trạng thái thanh toán, còn chứng từ trong API chi tiết chỉ dành cho ADMIN, MANAGER, CASHIER. WAREHOUSE và ACCOUNTANT giữ phạm vi phân hệ và không dùng API ghi tiền. Quyền RLS đọc chứng từ của ACCOUNTANT giữ nguyên. Các cột khóa gửi lại, thao tác nội bộ và lý do hoàn trên bảng thanh toán không được cấp đọc trực tiếp. Hàm phát hành hóa đơn thuộc schema riêng và được gọi từ giao dịch hoàn thành đã kiểm quyền.

## Quyền kho Phase 9

| Vai trò hoạt động | Trang và dữ liệu kho Phase 9 | Ghi kho và chuyển trạng thái pha chế |
|---|---|---|
| ADMIN | Các màn hình kho và đối chiếu | Nhà cung cấp, nguyên liệu, công thức, phiếu nhập, kiểm kê và thao tác đơn theo quyền hiện có |
| MANAGER | Các màn hình kho và đối chiếu | Sửa công thức và thao tác đơn theo quyền hiện có |
| WAREHOUSE | Các màn hình kho và đối chiếu | Nhà cung cấp, nguyên liệu, công thức, phiếu nhập và kiểm kê |
| ACCOUNTANT | Báo cáo đối chiếu kho. Quyền đọc trực tiếp phiếu đã ghi sổ theo Phase 3. | — |
| STAFF | Phạm vi đơn theo Phase 7 | Tiếp nhận, pha chế và phục vụ trong phạm vi đơn hiện có |
| CASHIER | Phạm vi thanh toán và đọc đơn theo Phase 8 | — |

Trang, API và RPC đều kiểm quyền theo hồ sơ Auth đang hoạt động. RPC ghi kiểm tra lại vai trò và từ chối JWT ẩn danh. Các hàm kho nội bộ không cấp quyền thực thi trực tiếp, quyền đọc bảng trực tiếp theo RLS cũ và không mở ghi bảng qua Data API. API ghi từ trình duyệt kiểm tra Origin, trả thông báo nghiệp vụ bằng tiếng Việt và không chuyển lỗi SQL nội bộ ra ngoài. Audit chốt tác nhân cho phiếu nhập, kiểm kê, công thức và xuất pha chế.

## Quyền kế toán Phase 10

| Vai trò hoạt động | Đọc và xuất | Ghi |
|---|---|---|
| ADMIN | Hóa đơn, điều chỉnh, thu chi, chi phí, báo cáo và CSV | Hoàn thành, hoàn tiền, hoàn kèm hủy, ghi chi phí và ghi phiếu chi |
| MANAGER | Hóa đơn, điều chỉnh, báo cáo và CSV | Hoàn thành, hoàn tiền, hoàn kèm hủy |
| STAFF | Bảng đơn và trạng thái thanh toán trong phạm vi Phase 7 | Hoàn thành đơn đủ điều kiện. Có thể gửi lại lần hoàn thành mà chính nhân viên đã thực hiện. |
| CASHIER | Bảng đơn, chứng từ thanh toán, hóa đơn và điều chỉnh | Thu tiền và hoàn tiền theo quyền Phase 8, bổ sung hoàn sau hoàn thành |
| ACCOUNTANT | Hóa đơn, điều chỉnh, thu chi, chi phí, báo cáo và CSV | Ghi nhận chi phí và phiếu chi cho chi phí hoặc phiếu nhập đã ghi sổ |
| WAREHOUSE | Phân hệ kho | Quyền kho Phase 9 |
| Khách | Hóa đơn và xác nhận thu hoặc hoàn của đơn trong phiên QR hợp lệ | Theo quyền khách Phase 8 |

Quyền trên được áp dụng ở trang, API và RPC. Chính sách RLS và quyền đọc trực tiếp từ Phase 3 được giữ nguyên. Giao dịch đóng đơn cần khóa bản ghi đơn. RPC ghi kế toán kiểm lại hồ sơ hoạt động và khóa chứng từ khi ghi chi. Bảng nghiệp vụ giữ quyền ghi qua giao dịch đã kiểm soát. Vai trò nhân viên chỉ có quyền thực thi RPC được cấp. Các hàm nội bộ và khóa idempotency không xuất cho khách.
