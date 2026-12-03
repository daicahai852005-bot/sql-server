# 06. Thiết kế dữ liệu mục tiêu (phase 2)
UUID PK mặc định; mã chứng từ unique; timestamptz UTC; created_at, updated_at; actor_id tham chiếu profiles. Tiền bigint VND >=0, lượng numeric(18,6), đơn giá kho numeric(24,8); profile id FK auth.users. Đã hiện thực 28 bảng trong hai migration ở supabase/migrations/. Bảng dưới đây là tóm tắt; SQL là nguồn cấu trúc thực tế.
| Bảng | Cột chính / ràng buộc |
|---|---|
| profiles | id, full_name, role, active |
| dining_tables | id, code unique, active |
| table_sessions | id, table_id FK, token_hash unique, expires_at, closed_at; một phiên mở/bàn |
| categories | id, name, active |
| products | id, category_id FK, name, description, base_price, image_url, active, available (Phase 5) |
| product_variants | id, product_id FK, name, price_delta, active |
| toppings | id, name, price, active |
| product_toppings | product_id, topping_id PK ghép |
| suppliers | id, code unique, name, phone, address |
| ingredients | id, code unique, name, unit, on_hand, reserved, avg_cost, reorder_level |
| recipes | id, product_id FK, variant_id FK nullable, version, active |
| recipe_items | recipe_id, ingredient_id PK ghép, quantity >0 |
| topping_recipe_items | topping_id, ingredient_id PK ghép, quantity >0 |
| orders | id, code, table_id FK, session_id FK, source, status, total, idempotency_key, request_hash, completed_at |
| order_items | id, order_id FK, product_id FK, name_snapshot, variant_snapshot, unit_price, qty, note, sugar, ice, line_total |
| order_item_toppings | id, order_item_id FK, topping_id FK, name_snapshot, price_snapshot, qty |
| order_recipe_snapshots | id, order_item_id FK, ingredient_id FK, quantity, unit, recipe_version |
| reservations | id, order_id FK, ingredient_id FK, qty, status; unique order+ingredient |
| payments | id, order_id FK, kind (charge/refund), method, status, amount, reference unique, confirmed_at, original_payment_id FK nullable |
| invoices | id, code unique, order_id FK unique, subtotal, total, issued_at |
| invoice_adjustments | id, invoice_id FK, payment_id FK unique, amount, reason, issued_at |
| purchase_receipts | id, code, supplier_id FK, status, posted_at, total |
| purchase_items | id, receipt_id FK, ingredient_id FK, qty, unit_cost, line_total |
| stock_movements | id, ingredient_id FK, type, qty_signed, unit_cost_snapshot, value, order_id/receipt_id nullable FK, event_key unique, posted_at |
| cash_vouchers | id, code, direction, category, amount, payment_id FK nullable unique, receipt_id FK nullable, expense_id FK nullable, posted_at |
| expenses | id, category, amount, recognized_at, description, actor_id |
| accounting_events | id, event_key unique, kind, amount, order_id/expense_id/adjustment_id nullable FK, recognized_at |
| audit_logs | id, actor_id FK nullable, action, entity, entity_id, metadata, created_at |
## Quan hệ
```mermaid
erDiagram
 DINING_TABLES ||--o{ TABLE_SESSIONS : opens
 TABLE_SESSIONS ||--o{ ORDERS : receives
 ORDERS ||--|{ ORDER_ITEMS : contains
 ORDERS ||--o{ PAYMENTS : pays
 ORDERS ||--o| INVOICES : issues
 ORDER_ITEMS ||--o{ ORDER_RECIPE_SNAPSHOTS : requires
 INGREDIENTS ||--o{ STOCK_MOVEMENTS : tracks
 SUPPLIERS ||--o{ PURCHASE_RECEIPTS : supplies
 PURCHASE_RECEIPTS ||--|{ PURCHASE_ITEMS : contains
 ORDERS ||--o{ ACCOUNTING_EVENTS : records
```
## Ràng buộc
on_hand >= reserved >=0; qty >0; total server calculated; unique idempotency scope theo phiên hoặc actor POS; trạng thái check/enum; khóa nguyên liệu theo thứ tự ID tránh race; khóa đơn khi chuyển trạng thái; invoice chỉ completed; thanh toán hoàn không vượt thu xác nhận. Index orders(status,created_at), order_id trên child, stock_movements(ingredient_id,posted_at), accounting_events(recognized_at,kind). Không cascade xóa chứng từ; soft deactivate master. RLS theo docs/12. Migrations versioned và seed lặp an toàn.

## Trạng thái phase 2
PostgreSQL 15+ (unique nulls not distinct), config local CLI 17; mặc định deny toàn bộ client role. Chưa triển khai policy theo vai trò. Trigger bảo vệ đơn đã đóng, chứng từ, payment/refund, điều chỉnh và accounting event; transaction toàn luồng và kiểm soát chuyển trạng thái đầy đủ sẽ bổ sung theo phase 6–10. Không dùng service_role ở client.

## Bổ sung Phase 5

- `20261201090300_menu_tables_qr.sql` thêm `products.available` mặc định `true`. `active` quyết định có đưa món ra thực đơn hay không. `available` là cờ phục vụ do quản lý đặt. Khả năng phục vụ công khai còn yêu cầu công thức đang hoạt động, có ít nhất một dòng định lượng và mọi nguyên liệu trong công thức đều đang hoạt động. Mỗi kích cỡ phải có công thức theo kích cỡ. Topping phải có định lượng hợp lệ của chính nó. Kiểm tra tồn thuộc luồng đặt đơn sau.
- Các RPC quản lý xác minh `ADMIN` hoặc `MANAGER` hoạt động bằng `profiles`. Lưu món và liên kết topping trong một giao dịch. Bản ghi món, danh mục, kích cỡ, topping và bàn vẫn được giữ khi ngừng hoạt động. Giá danh mục hiện tại và giá đã lưu trên các dòng chứng từ độc lập.
- `phase5_table_session` khóa hàng bàn, đóng phiên đã quá hạn trước khi mở thay thế và kiểm tra ID phiên hiện hành khi đóng hoặc đổi mã. Index `one_open_session_per_table` vẫn giữ hiệu lực. `table_sessions.token_hash` chỉ giữ SHA-256 dạng hex. Các thao tác quản lý ghi `audit_logs` mà không lưu mã QR hay token.
- `20261201090400_menu_image_storage.sql` tạo bucket công khai `menu-images` cho ảnh món, chỉ cho phép WebP tối đa 1 MiB. RLS cho phép `ADMIN` và `MANAGER` hoạt động tạo tệp với khóa ngẫu nhiên. Máy chủ kiểm tra nội dung JPEG, PNG hoặc WebP đầu vào tối đa 750 KiB và chuyển thành WebP. Tệp cũ được giữ khi đổi ảnh.
- `20261201090500_phase5_admin_management.sql` bổ sung `ADMIN` vào kiểm tra quyền chung của RPC quản lý và chính sách tải ảnh. Quyền truy cập bảng nghiệp vụ trực tiếp tiếp tục theo chính sách Phase 3.
- Hai RPC đọc công khai chỉ trả các cột đã chọn từ thực đơn hoặc mã bàn và hạn của phiên hợp lệ. `anon` vẫn không có quyền đọc trực tiếp bảng nghiệp vụ. Seed Phase 2 áp dụng theo quy trình riêng và giữ nguyên nội dung.

## Bổ sung Phase 6

- `20261201090600_phase6_customer_orders.sql` thêm hạn giữ và mã bàn tại lúc đặt trên `orders`, giá gốc và phụ thu kích cỡ trên `order_items`. Các cột mới cho phép `NULL` với đơn cũ. Chỉ mục lọc giúp tìm đơn QR `PENDING` hết hạn. Khóa duy nhất theo phiên và idempotency giữ từ Phase 2.
- `order_item_toppings.qty` là số phần cho mỗi ly. `order_recipe_snapshots.quantity` là tổng định lượng của cả dòng sau khi nhân số ly, cộng topping, và thay định lượng đường hoặc đá nếu có. `recipe_version` ghi phiên bản công thức của món hoặc kích cỡ tại lúc đặt.
- `coffee_private.recipe_customizations` định nghĩa mức `LESS`, `NONE` hoặc `MORE` cho đường hoặc đá trên đúng phiên bản công thức. Mỗi lựa chọn thay định lượng một nguyên liệu đã có trong công thức. `DEFAULT` lấy định lượng gốc. Hai nhóm không dùng chung một nguyên liệu. Menu công khai chỉ đọc khóa lựa chọn.
- `phase6_checkout` chốt giá và định lượng, khóa nguyên liệu theo UUID, kiểm tra `on_hand - reserved` rồi ghi đơn, snapshot và giữ tồn cùng giao dịch. `phase6_release_expired` khóa đơn trước, khóa nguyên liệu cùng thứ tự, đổi `HELD` sang `RELEASED` và ghi audit khi hủy đơn bỏ dở.
## Bổ sung Phase 6.1

Migration `20261201090700_phase61_recipe_choices.sql` mở rộng ràng buộc của `coffee_private.recipe_customizations` và hàm kiểm tra đầu vào giỏ. Mỗi lựa chọn mới thay lượng của nguyên liệu đã thuộc đúng phiên bản công thức. Kích cỡ có công thức riêng. Số phần topping dùng định lượng của `topping_recipe_items`. Các giá trị cũ trong giỏ và snapshot vẫn được hỗ trợ. [Định lượng mẫu](11_INVENTORY_MANAGEMENT.md#công-thức-minh-họa-phase-61)
## Bổ sung Phase 7

Migration `20261201090800_phase7_order_workflow.sql` thêm `order_feed` với một hàng chứa số phiên bản. Trigger ghi phiên bản khi đơn hoặc giao dịch thanh toán thay đổi. Publication chỉ cần nhận bảng tín hiệu này. Lịch sử đơn dùng `audit_logs`, có trạng thái cũ/mới, giờ, ID nhân viên và tên hiển thị tại lúc thao tác. Lý do hủy thuộc góc nhìn nhân viên.

RPC đọc bảng đơn kiểm tra phạm vi vai trò trước khi lấy snapshot. Chỉ mục hỗ trợ tìm đơn theo bàn, lấy lịch sử và quét hạn giữ. RPC thay đổi trạng thái, Cron và bộ bảo vệ bàn dùng các bảng đơn, phiên, nguyên liệu và giữ tồn hiện có.
