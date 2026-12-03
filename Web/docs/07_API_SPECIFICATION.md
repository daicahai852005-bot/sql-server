# 07. Hợp đồng API dự kiến
Prefix /api; JSON success {data}, lỗi {error:{code,message,field?}}; 400 input, 401 thiếu phiên, 403 sai quyền, 404 không thấy tài nguyên trong phạm vi, 409 conflict/thiếu kho/trạng thái, 500 chung. Không lộ SQL/secret. Validate server, pagination danh sách (page,limit), filter dates ISO.
| Method/path | Input & kết quả | Quyền |
|---|---|---|
| POST /orders/:id/transition | target, reason → trạng thái mới | nhân viên phù hợp |
| POST /orders/:id/payments | method, idempotency → pending hoặc confirmed demo | chủ phiên/thu ngân |
| POST /payments/:id/refund | amount, reason, key → refund | quản lý/thu ngân được cấp |
| GET /orders/:id/invoice | invoice snapshot | chủ phiên/nhân viên |
| GET /admin/orders | status,table,date → list | nhân viên |
| CRUD /admin/employees, suppliers, ingredients, recipes | validate DTO; delete = deactivate | theo vai trò |
| POST /admin/purchases | supplier, lines → draft | kho |
| POST /admin/purchases/:id/post | key → posted, stock movements | kho |
| POST /admin/stock-adjustments | ingredient, qty, reason,key | kho/quản lý |
| POST /admin/vouchers | category, amount, direction, reference | kế toán |
| POST /admin/expenses | category,amount,date,description | kế toán |
| GET /admin/reports | from,to,type,format=json/csv | kế toán/quản lý |
## Ví dụ
Đăng nhập bằng Supabase Auth, session cookie; không tự phát hành password/token. Realtime dùng subscription có RLS, không phải API ghi đơn.

## Hợp đồng đã triển khai trong Phase 3

| Method/path | Kết quả | Quyền |
|---|---|---|
| GET /api/auth/session | `{data:{id,fullName,role}}` | Nhân viên có phiên hợp lệ và hồ sơ hoạt động |
| GET /api/admin/employees | `{data:[{id,fullName,role,active}]}` theo tên, tối đa 100 hồ sơ | ADMIN hoạt động |

Hai API trả 401 khi thiếu phiên hợp lệ, 403 khi hồ sơ bị khóa, thiếu hồ sơ hoặc sai quyền, và 503 khi dịch vụ xác thực hoặc truy vấn gián đoạn. Đăng nhập và đăng xuất dùng Server Actions từ giao diện nhân viên.

## Hợp đồng đã triển khai trong Phase 5

| Method/path | Kết quả | Quyền |
|---|---|---|
| GET `/api/menu` | `{data:{categories,products}}`, gồm món và nhóm đang hoạt động, giá dạng chuỗi số nguyên VND, ảnh, mô tả, khả năng phục vụ, kích cỡ và topping. Trả 503 khi truy vấn gián đoạn. | Công khai |
| GET `/menu?table=<token>` | Chuyển nội bộ đến trình xử lý xác minh. Trình duyệt nhận 303 đến URL sạch. | Công khai |
| GET `/api/menu/session?table=<token>` | Băm token và tra phiên. Trả cookie khách và 303 đến `/menu` nếu hợp lệ. Khi thất bại, xóa cookie khách và chuyển đến `/menu?session=invalid`, `expired`, `closed` hoặc `unavailable`. | Công khai |

`/menu` dùng cùng truy vấn với `/api/menu`. Khách tìm kiếm và lọc trên danh sách đã công bố. Đường dẫn xác minh đặt `Referrer-Policy: no-referrer` và `Cache-Control: private, no-store`. Cookie có hạn theo phiên bàn và chỉ mang token ngẫu nhiên với cờ `HttpOnly`, `SameSite=Lax` và `Secure` trên HTTPS production.

Các màn hình `/admin/categories`, `/admin/products`, `/admin/toppings`, `/admin/tables` và `/admin/qr` dùng Server Actions và yêu cầu `ADMIN` hoặc `MANAGER` hoạt động. Các RPC `phase5_admin_menu`, `phase5_admin_tables`, `phase5_save_menu`, `phase5_save_table` và `phase5_table_session` kiểm tra lại vai trò trong PostgreSQL. Cột token hash không có trong các kết quả trả về. Hai RPC công khai `phase5_public_menu` và `phase5_resolve_session` chỉ cấp quyền thực thi với đầu ra đã giới hạn.

## Hợp đồng đã triển khai trong Phase 6

| Method/path | Dữ liệu và kết quả |
|---|---|
| GET `/api/cart/session` | Xác minh cookie QR rồi trả `{data:{id,code,expiresAt}}`. `id` dùng để phân vùng giỏ, quyền vẫn dựa trên cookie. |
| POST `/api/orders` | Nhận `{sessionId,key,items,quote}`. `quote:null` yêu cầu kiểm tra giá và tồn, trả `{data:{kind:"quote",quote:{id,table,total,lines}}}`. Gửi lại với `quote.id` để xác nhận. Báo giá cũ trả báo giá mới. Ghi thành công hoặc gửi lặp hợp lệ trả `{data:{kind:"order",order}}`. |
| GET `/api/orders/:id` | Trả mã, bàn, trạng thái, thời điểm, dòng món, tổng và trạng thái thanh toán của đơn QR thuộc phiên hiện hành. Trả 404 cho đơn ngoài phiên hoặc không tồn tại. |

Mỗi dòng gửi `{productId,variantId,quantity,toppings,sugar,ice,note}`. Danh sách topping dùng `{id,quantity}` cho số phần mỗi ly. Kích cỡ mặc định dùng `null`. Đường và đá dùng `DEFAULT` hoặc lựa chọn đã cấu hình cho công thức. Giới hạn 64 KiB JSON, 20 dòng, 20 ly mỗi cấu hình, 60 ly mỗi đơn, 5 loại topping trên mỗi ly, 3 phần mỗi loại và ghi chú tối đa 250 ký tự.

Giá DB trả dạng chuỗi số nguyên VND. Thiếu hoặc hết hạn phiên trả 401, sai Origin trả 403, giỏ sai định dạng trả 400, cấu hình không hợp lệ trả 422, thiếu tồn hoặc khóa gửi lại khác nội dung trả 409. Tất cả dữ liệu đơn đi qua RPC giới hạn cho credential riêng ở máy chủ. Phản hồi riêng tư dùng `no-store`.
## Lựa chọn Phase 6.1

`sugar` nhận thêm `PCT_30`, `PCT_50`, `PCT_70` và `PCT_100`. `ice` nhận thêm `REGULAR`. `NONE` trong nhóm đường nghĩa là không thêm đường. `DEFAULT`, `LESS`, `NONE` và `MORE` vẫn tương thích với giỏ và đơn Phase 6. Các lựa chọn cụ thể phải hiện diện trong công thức của đúng món và size. Menu công khai chỉ trả khóa lựa chọn. API báo giá, xác nhận và theo dõi đơn trả các lựa chọn đã tính hoặc đã lưu cùng giá bán và tên topping.
## Hợp đồng Phase 7

| Điểm cuối | Trả về |
|---|---|
| GET `/api/admin/orders` | Đơn theo mã `code`, `table`, `status`, `payment`, ngày VN `day`, `sort`, `history`, `page`. Trả số đếm theo trạng thái, danh sách đơn chờ gần nhất, cờ còn trang và người xem đã xác minh. |
| GET `/api/admin/orders/[id]` | Chi tiết đơn, trạng thái thanh toán, snapshot và lịch sử phù hợp quyền. |
| POST `/api/admin/orders/[id]` | Nhận `expected`, `target`, `reason` khi hủy. So khớp Origin, tài khoản hoạt động và trạng thái hiện tại. Trả 409 khi xung đột hoặc thao tác chưa đủ điều kiện. |
| GET `/api/admin/orders/realtime` | Access JWT của nhân viên đã xác minh, ID và vai trò. Chỉ dùng trong bộ nhớ để đăng ký feed. HTTP `private, no-store`. |
| GET `/api/orders/[id]` | Bổ sung `updatedAt` và lịch sử công khai. Cookie QR vẫn phải thuộc phiên của đơn. |

Tổng tiền và tiền dòng là chuỗi số nguyên VND. Khi nhận tín hiệu Realtime, trình duyệt đọc lại danh sách và chi tiết qua HTTP. Khách nhận mốc trạng thái và thời gian qua polling.

## Hợp đồng Phase 8

| Điểm cuối | Dữ liệu và quyền |
|---|---|
| POST `/api/orders/[id]/payment` | Cookie QR đúng phiên, Origin cùng ứng dụng. Nhận `{method:"CASH"}` để lưu lựa chọn theo đơn, hoặc `{key,method:"DEMO_QR",outcome:"success"\|"failure"}` để thử QR. Trả lựa chọn tiền mặt hoặc kết quả lần thử, kể cả lần thử thất bại đã được lưu. |
| POST `/api/admin/orders/[id]/payment` | Phiên nhân viên đang hoạt động, Origin cùng ứng dụng. Nhận `{action:"cash",key,confirmed:true}` cho ADMIN, MANAGER hoặc CASHIER. Hoàn tiền nhận `{action:"refund"\|"cancel",key,confirmed:true,charge,amount,expectedRemaining,reason}`. Chỉ ADMIN và MANAGER dùng `cancel`. |
| GET `/api/orders/[id]` và GET `/api/admin/orders/[id]` | Bổ sung `payment` chứa lựa chọn tiền mặt và chứng từ đã xác nhận, cùng `invoice` nếu đã phát hành. Nhân viên theo phạm vi quyền hiện có. Thu ngân và quản lý đủ quyền thấy thêm khoản có thể hoàn. |
| GET `/api/admin/orders` | Thêm cờ `simulatedPayment` cho đơn có khoản thu mô phỏng đã xác nhận. Sự kiện feed tiếp tục yêu cầu đọc lại HTTP. |

`key` là UUID cho lần thử. Cùng khóa với cùng giao dịch trả lại kết quả đã ghi. Khác nội dung hoặc xung đột trạng thái trả 409. Máy chủ lấy số tiền thu từ đơn đã lưu. Số hoàn và số dư đối chiếu nhận dưới dạng chuỗi nguyên VND. API ghi nhận thanh toán không phát hành hóa đơn. Dữ liệu hóa đơn được đọc cùng snapshot đơn qua GET đã kiểm quyền. Tất cả phản hồi riêng tư dùng `no-store`.

Phản hồi thành công của API nhân viên có `orderId` và chứng từ đã xác nhận. Sau RPC hoàn tiền, máy chủ đọc lại đúng UUID bằng cùng phiên Supabase để đối chiếu giao dịch và mã phiếu. Với hoàn kèm hủy, đơn phải có `CANCELLED` và `REFUNDED`. Nếu chưa đối chiếu được dữ liệu đã ghi, API trả 503 và nút **Thử lại yêu cầu này** gửi lại bằng khóa ban đầu.

## Hợp đồng Phase 9

Các màn hình kho đọc RPC `phase9_inventory_read` trong Next.js server bằng phiên của nhân viên. Tham số gồm `p_section`, UUID chi tiết phiếu hoặc `null`, số trang và UUID nguyên liệu lọc lịch sử hoặc `null`. Phân trang 30 dòng cho phiếu và biến động. Số tiền và số lượng trả dạng chuỗi thập phân. Dữ liệu được giới hạn theo mục truy cập.

`POST /api/admin/inventory` nhận JSON `{action,row}`, trả `{data:{id}}`. Endpoint kiểm Origin và hồ sơ hoạt động, RPC `phase9_inventory_write` kiểm lại quyền và dữ liệu trong PostgreSQL.

| `action` | Trường trong `row` |
|---|---|
| `supplier` | `id` hoặc null để tạo, `code`, `name`, `active`, `phone`, `address` |
| `ingredient` | `id` hoặc null để tạo, `code`, `name`, `active`, `unit`, `reorderLevel`. Mã và đơn vị chỉ được đặt khi tạo. |
| `recipe` | `kind` là `product` hoặc `topping`, `id` của món hoặc topping, `variantId` hoặc null, `expected` từ lần đọc và `items:[{ingredientId,quantity}]`. |
| `savePurchase` | `id` UUID cố định cho phiếu, `revision:0` khi tạo hoặc phiên bản hiện tại khi sửa, `supplierId`, `items:[{ingredientId,quantity,unit,unitPrice}]`. |
| `postPurchase`, `cancelPurchase` | `{id,revision}` của phiếu đang xem. |
| `adjust` | `id` nguyên liệu, `key` UUID của yêu cầu, `expected` tồn lúc xem, `counted` số thực đếm, `reason`, `correctionId` tùy chọn trỏ tới điều chỉnh cùng nguyên liệu. |

Định lượng, đơn giá và tồn gửi dưới dạng chuỗi số với dấu chấm thập phân. Thao tác sai quyền trả 403. Phiếu hoặc phiên bản thay đổi, nguyên liệu chưa sẵn sàng và kiểm đếm dưới lượng giữ trả 409. Yêu cầu lặp hợp lệ khi ghi sổ hoặc kiểm kê trả lại ID đã ghi.

`POST /api/admin/orders/[id]` dùng hợp đồng Phase 7 cho `PREPARING`, `READY` và `SERVED`. Pha chế yêu cầu `expected:"ACCEPTED"`, đủ thanh toán và giữ tồn khớp snapshot. API trả 409 `PAYMENT_REQUIRED` nếu chưa thanh toán đủ hoặc `STOCK_RESERVATION_MISMATCH` nếu giữ tồn không khớp. Gửi lại yêu cầu pha chế khi đơn vẫn `PREPARING` và đã ghi xuất Phase 9 trả lại `PREPARING`. Hoàn thành và hủy sau pha chế theo hợp đồng Phase 10 bên dưới.

## Hợp đồng Phase 10

| Endpoint | Dữ liệu và kết quả | Quyền |
|---|---|---|
| POST `/api/admin/orders/[id]` | `expected:"SERVED"`, `target:"COMPLETED"`. Trả `COMPLETED` khi hoàn thành và khi gửi lại cùng chuyển tiếp đã ghi. Đơn chưa đủ thu, sai bước hoặc không khớp snapshot bị từ chối. | ADMIN, MANAGER, STAFF trong phạm vi đơn |
| POST `/api/admin/orders/[id]/payment` | Giữ hợp đồng Phase 8. `action:"cancel"` sau pha chế hoàn hết số dư, hủy và ghi hao tổn. `action:"refund"` trên đơn hoàn thành hoàn theo số tiền và phát hành điều chỉnh. `expectedRemaining` chống thao tác từ số dư cũ. | ADMIN, MANAGER cho hoàn kèm hủy. ADMIN, MANAGER, CASHIER cho hoàn đơn hoàn thành. |
| POST `/api/admin/expenses` | `key` UUID, `category`, `amount` chuỗi VND nguyên dương, `date` ngày nghiệp vụ và `description`. Trả mã chi phí `CP-…`. | ADMIN, ACCOUNTANT |
| POST `/api/admin/vouchers` | `key` UUID, `kind` là `SUPPLIER_PAYMENT` hoặc `OPERATING_PAYMENT`, `code` của phiếu nhập hoặc chi phí, `amount` chuỗi VND nguyên dương, `confirmed:true`. Trả mã phiếu chi `PC-A-…`. | ADMIN, ACCOUNTANT |
| GET `/api/admin/reports` | `type=revenue\|cost-of-goods\|profit`, `mode=actual\|demo`, `from`, `to`, `format=json\|csv` và `page` cho JSON. | ADMIN, MANAGER, ACCOUNTANT |

Báo cáo mặc định hiển thị tháng hiện tại đến hôm nay theo giờ Việt Nam. Hai ngày lọc là ngày bao gồm, tối đa 366 ngày. JSON có tối đa 30 chứng từ mỗi trang và số tổng cho cả kỳ. CSV xuất các chứng từ nguồn cùng phạm vi ngày, tối đa 10.000 dòng, hỗ trợ UTF-8 và bảo vệ trường văn bản dễ bị bảng tính hiểu thành công thức. Nếu quá giới hạn, API trả `422 EXPORT_LIMIT`.

Các trang `/admin/invoices`, `/admin/cash-receipts`, `/admin/cash-payments`, `/admin/expenses` và báo cáo đọc dữ liệu bằng RPC có xác thực. Chi tiết hóa đơn dùng `/admin/invoices?id=<uuid>`, gồm snapshot và các điều chỉnh. Khách dùng lại `GET /api/orders/[id]` với cookie phiên QR. API ghi chi phí và phiếu chi kiểm Origin. Gửi lại đúng khóa và nội dung trả cùng mã. Các khoản vượt số dư hoặc dùng lại khóa với nội dung khác trả 409.
