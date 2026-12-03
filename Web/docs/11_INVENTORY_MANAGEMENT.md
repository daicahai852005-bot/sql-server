# 11. Quản lý kho
Đơn vị cơ sở g, ml, cái; số lượng decimal. Quy đổi nhập kg/l sang đơn vị cơ sở trước khi lưu; không đổi đơn vị khi có lịch sử nếu chưa migration. Tồn khả dụng = on_hand − reserved; ngưỡng cảnh báo theo ingredient.
## Quy trình
Phiếu nhập nháp có NCC, dòng qty/đơn giá; xác nhận một lần, stock movement IN, cập nhật on_hand và giá bình quân di động = (tồn cũ × giá cũ + giá trị nhập)/(tồn cũ + qty nhập). Nếu tồn cũ 0 thì dùng giá nhập. Không ghi chi phí bán hàng ngay.
Đặt đơn: tính recipe theo variant và topping, snapshot định lượng, lock toàn bộ nguyên liệu, kiểm khả dụng, reserve tất cả hoặc rollback. Ví dụ 2 cà phê sữa giữ 50g,60ml,300g,2 ly,2 ống.
PREPARING: lock order+ingredient, giảm on_hand và reserved, lưu movement OUT và giá bình quân snapshot tại thời điểm xuất. COMPLETED: phân loại cost đã xuất thành COGS, không trừ kho lần thứ hai. Nếu hủy trước pha chế release; sau pha chế ghi tổn thất không hồi kho tự động. Tổng hợp tồn đầu + nhập − xuất ± điều chỉnh = tồn cuối. Kiểm kê/điều chỉnh có lý do, quyền và chứng từ; không âm tồn kể cả đã reserve.
Báo cáo tồn và giá trị kho, phiếu nhập/xuất, tiêu hao theo món. Seed: 1000g cà phê 200đ/g, 1000ml sữa 100đ/ml, 3000g đá tổng giá 10.000đ, 100 ly 2.000đ/cái, 100 ống 500đ/cái; làm tròn dòng xuất đá (300g = 1.000đ). Recipe minh họa docs/04.

## Giữ và trả tồn trong Phase 6

Đơn mới có một bản ghi `HELD` cho mỗi nguyên liệu, tổng hợp từ các dòng món. Xác nhận khóa các hàng nguyên liệu theo UUID và tính lại tồn khả dụng. Nếu bất kỳ nguyên liệu nào thiếu, giao dịch hủy toàn bộ. `on_hand` và giá bình quân giữ nguyên.

Hạn giữ là 15 phút. Job chạy mỗi phút gọi `phase6_release_expired` theo lô. Hàm bỏ qua đơn đã được xử lý, đã xuất nguyên liệu, đã thu tiền hoặc đang chờ xử lý thanh toán. Với đơn bỏ dở, hàm giảm `reserved`, giữ lại hàng với trạng thái `RELEASED`, hủy đơn và ghi audit trong cùng giao dịch. Bước gửi đơn cũng chạy thu hồi theo lô riêng trước khi kiểm tra tồn.

Giai đoạn tiếp nhận, thanh toán và xuất kho sau này dùng cùng khóa hàng đơn, rồi khóa nguyên liệu theo UUID. Luồng thanh toán cần giải quyết giao dịch chờ thành công hoặc thất bại trước khi quyết định trả tồn. Các mức đường hoặc đá cần định lượng theo phiên bản công thức thực tế trước khi mở lựa chọn.
## Công thức minh họa Phase 6.1

Định lượng và đơn giá trong phần này là giả định cho bài tập. Đơn giá tính bằng VND trên đơn vị kho và dùng để lập phiếu nhập thử trên cơ sở dữ liệu phát triển. Đơn giá thực tế dùng giá bình quân từ chứng từ. Script dữ liệu tạo nguyên liệu mới với tồn và giá bình quân bằng 0.

| Món | Thành phần cho size S (ngoài đá, ly và ống hút) | Topping phù hợp |
|---|---|---|
| Cà phê sữa | 25 g cà phê, 30 ml sữa đặc, 55 ml nước, 5 g đường thêm | Thạch cà phê, kem sữa |
| Bạc xỉu | 12 g cà phê, 25 ml sữa đặc, 110 ml sữa tươi, 30 ml nước | Thạch cà phê, trân châu |
| Matcha Latte | 3 g bột matcha, 140 ml sữa tươi, 35 ml nước, 12 g đường thêm | Trân châu, kem sữa |
| Trà đào cam sả | 4 g trà đen, 45 g đào, 35 ml nước cam, 8 g sả, 130 ml nước, 16 g đường thêm | Trân châu |

M tăng lượng phần nước uống lên 1,25 lần, L tăng lên 1,5 lần. Mỗi ly dùng một ly và một ống hút. Mức đá thường theo S/M/L là 150/180/210 g. Không đá dùng 0 g, ít đá dùng 50%, thêm đá dùng 120%. Topping tính riêng theo số phần mỗi ly. Một phần dùng 30 g trân châu đã nấu, 25 g thạch cà phê hoặc 25 ml kem sữa.

Mức đường dùng 0%, 30%, 50%, 70% hoặc 100% lượng đường cát theo size. Bạc xỉu lấy vị ngọt từ sữa đặc và không có lựa chọn đường thêm. Cà phê sữa chọn **Không thêm đường** vẫn dùng đủ sữa đặc theo size và vẫn có đường từ sữa đặc.

| Nguyên liệu mới | Đơn giá giả định cho phiếu nhập thử |
|---|---:|
| Đường cát | 30/g |
| Sữa tươi | 36/ml |
| Bột matcha | 900/g |
| Trà đen | 180/g |
| Đào miếng | 115/g |
| Nước cam | 45/ml |
| Sả | 35/g |
| Nước lọc | 1/ml |
| Trân châu đã nấu | 65/g |
| Thạch cà phê thành phẩm | 75/g |
| Kem sữa | 100/ml |

Ví dụ trong bộ dữ liệu này, một ly Cà phê sữa L không thêm đường, thêm đá và một phần thạch có giá bán 50.000 VND nếu giá gốc là 35.000 VND. Đặt ly này giữ 45 ml sữa đặc, 252 g đá và 25 g thạch. Công thức gốc ở Phase 2 vẫn dùng trong ví dụ kế toán trước đó. [Quy tắc kế toán](04_ACCOUNTING_RULES.md)
## Giữ tồn đơn đã tiếp nhận trong Phase 7

Đơn QR `PENDING` và `ACCEPTED` dùng hạn 15 phút từ lúc đặt. Tiếp nhận không gia hạn. Job bỏ qua khoản thu đang chờ hoặc đã xác nhận và đơn đã tiêu hao. Hủy của nhân viên trước pha chế yêu cầu lý do và áp dụng cùng điều kiện an toàn. Hai luồng khóa đơn rồi khóa nguyên liệu theo UUID. Chỉ các dòng `HELD` chuyển sang `RELEASED` và giảm `reserved`. Ghi audit, chuyển trạng thái và trả giữ trong cùng giao dịch.

## Thao tác kho Phase 9

- **Nguyên liệu** hiển thị tồn thực tế, đang giữ, khả dụng, giá bình quân và ngưỡng. Cảnh báo khi nguyên liệu hoạt động có `on_hand − reserved` nhỏ hơn hoặc bằng ngưỡng. Đơn vị và mã giữ cố định sau khi tạo. Nguyên liệu đang được giữ hoặc dùng trong công thức đang hoạt động cần xử lý các liên kết trước khi ngừng dùng.
- **Công thức** sửa định lượng theo từng món, cỡ và topping. Mỗi lần lưu công thức món tạo phiên bản mới. Khi chỉnh lượng nguyên liệu dùng cho lựa chọn đường hoặc đá, lượng của từng lựa chọn được nhân với tỷ lệ lượng cơ sở mới/cũ, làm tròn 6 chữ số và giữ mức 0. Để bảo toàn các tùy chọn đang có, không thể bỏ nguyên liệu mà tùy chọn tham chiếu. Sửa topping ghi lượng trước và sau vào audit. Snapshot của các đơn đã đặt giữ nguyên.
- **Phiếu nhập** chọn nhà cung cấp và tối đa 50 nguyên liệu khác nhau. Lưu nháp, sửa hoặc hủy nháp, rồi xác nhận ghi sổ. Phiếu chốt mã, tên, định lượng và giá. Khi nhập theo kg hoặc lít, nhân lượng với 1.000 và chia đơn giá cho 1.000. Cho tối đa 6 chữ số thập phân ở lượng, 8 ở đơn giá cơ sở và 5 ở đơn giá theo kg/lít để quy đổi đúng 8 chữ số cơ sở. Thành tiền từng dòng làm tròn đến đồng rồi cộng lên tổng phiếu.
- Giá bình quân mới là `(tồn cũ × giá bình quân cũ + thành tiền dòng đã làm tròn) / (tồn cũ + lượng nhập)`, lưu 8 chữ số thập phân. Với tồn cũ 0, dùng giá thực nhập tính từ thành tiền đã làm tròn chia lượng nhập. Ví dụ tồn 1.000 g giá 200 VND/g, nhập 0,5 kg giá 400.000 VND/kg thì tồn là 1.500 g, giá bình quân 266,66666667 VND/g. Gửi lặp ghi sổ cùng phiếu và phiên bản trả kết quả cũ. Lịch sử `DEMO61-RESTOCK` giữ nguyên. Trạng thái ghi sổ phiếu theo dõi nghiệp vụ tồn. Thanh toán NCC, phiếu chi và chi phí thuộc nghiệp vụ kế toán riêng.
- **Kiểm kê** nhập số thực đếm và lý do. Dưới khóa nguyên liệu, PostgreSQL đối chiếu tồn đã xem, chặn số thực đếm thấp hơn lượng đang giữ và ghi movement `ADJUSTMENT` có dấu, giá bình quân hiện hành, tác nhân và audit. Gửi lại cùng khóa và nội dung trả cùng movement. Sửa một lần kiểm đếm bằng dòng điều chỉnh mới tham chiếu dòng cũ trong lịch sử.
- **Biến động kho** cho lọc theo nguyên liệu và liên kết về phiếu nhập. **Tồn kho** đối chiếu lượng nhập, xuất, điều chỉnh và tổng `HELD` với số dư ghi trên nguyên liệu. Sổ dùng cả lịch sử, gồm phiếu tồn đầu. Sai lệch dữ liệu lịch sử được hiển thị, số dư không tự sửa.

### Xuất khi pha chế

Đơn `ACCEPTED` phải có thanh toán `PAID`. PostgreSQL khóa đơn, rồi khóa nguyên liệu theo UUID. Hàm yêu cầu tập giữ `HELD` khớp tổng định lượng và đơn vị trong snapshot, gồm size, đường, đá và topping. Sau khi đối chiếu lượng giữ giữa các đơn, giao dịch giảm `on_hand` và `reserved`, chuyển giữ sang `CONSUMED`, ghi một movement `OUT` cho mỗi nguyên liệu, chốt giá bình quân và ghi audit tiến độ `PREPARING`. Các bước `READY` và `SERVED` yêu cầu đã xuất. Cron tiếp tục bỏ qua đơn đã thu tiền hoặc đã xuất.

Trước pha chế, hủy đủ điều kiện trả lượng giữ và giữ nguyên `on_hand`. Sau pha chế, số lượng đã xuất là tiêu hao thực tế. Phase 10 dùng giá trị `OUT` đã chốt để ghi `WASTE` khi hoàn và hủy đơn hoặc ghi `COGS` khi hoàn thành. Tồn thực tế, lượng giữ và dòng xuất đã ghi được bảo toàn trong hai giao dịch. [Quy tắc kế toán Phase 10](04_ACCOUNTING_RULES.md#ghi-sổ-và-đối-soát-phase-10)
