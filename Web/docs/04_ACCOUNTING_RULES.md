# 04. Quy tắc kế toán nội bộ (mô phỏng học tập)

Giữ riêng dòng tiền, doanh thu và giá vốn. VND số nguyên; số lượng nguyên liệu decimal theo đơn vị g/ml/cái. Làm tròn tiền tới đồng ở dòng chứng từ, phân bổ chênh lệch làm tròn minh bạch. Múi giờ báo cáo Asia/Ho_Chi_Minh. Giả định demo không thuế/giảm giá; nếu bổ sung phải có đặc tả và test.
| Sự kiện | Ghi nhận |
|---|---|
| Đặt đơn | Giữ nguyên liệu, không doanh thu/thu tiền |
| Thanh toán xác nhận | Một giao dịch thu, phiếu thu liên kết; khoản nhận trước |
| Bắt đầu pha chế | Xuất thực tế từ giữ tồn; snapshot giá vốn, chờ phân loại |
| Hoàn thành | Lập hóa đơn nội bộ duy nhất; chuyển khoản nhận trước thành doanh thu; phân loại giá vốn hàng bán; không thu tiền lần hai |
| Hủy trước pha chế | Giải phóng giữ tồn; nếu đã thu thì hoàn tiền; không doanh thu/giá vốn |
| Hủy sau pha chế | Hao tổn theo giá vốn đã xuất, không ghi giá vốn hàng bán; hoàn tiền nếu có |
| Hoàn tiền sau hoàn thành | Chứng từ điều chỉnh doanh thu và dòng tiền; không tự hoàn tồn hoặc xóa giá vốn |
| Nhập kho | Tăng tài sản tồn; thanh toán NCC là chi tiền, không tính ngay toàn bộ vào chi phí vận hành |
| Chi vận hành | Chi phí điện nước, thuê mặt bằng... theo ngày ghi nhận; phiếu chi liên kết nếu trả |

## Công thức

Doanh thu thuần = doanh thu đơn hoàn thành − giảm trừ/hoàn tiền đã ghi nhận.
Lãi gộp = doanh thu thuần − giá vốn hàng bán. Lãi mô phỏng = lãi gộp − chi phí vận hành − tổn thất. Tỷ suất lãi gộp = lãi gộp/doanh thu thuần ×100 (nếu mẫu số 0 thì N/A).
Dòng tiền thu ròng = thu xác nhận − tiền hoàn; dòng tiền chi tổng gồm NCC và vận hành (không trừ hoàn tiền hai lần). Báo cáo tách ngày thu, ngày hoàn thành và ngày điều chỉnh.

## Dữ liệu minh họa

Cà phê sữa 35.000đ; công thức 25g cà phê 5.000đ + 30ml sữa 3.000đ + 150g đá 500đ + ly 2.000đ + ống hút 500đ = 11.000đ/ly. 2 ly: thu 70.000đ; lúc hoàn thành doanh thu 70.000, giá vốn 22.000, lãi gộp 48.000; xuất 50g/60ml/300g/2/2. Ví dụ độc lập 12.000đ/ly trong handoff cho lãi 46.000đ, không dùng chung bộ seed.

## Kiểm soát

Giá vốn bình quân di động đề xuất (docs/11), không hard-code. Mọi nghiệp vụ ghi sổ atomic, unique event key, nhật ký; invoice và snapshot không cập nhật theo giá hiện hành. Chứng từ nội bộ không phải hóa đơn điện tử hợp pháp. Phạm vi pháp lý, thuế, hệ thống tài khoản chính thức chưa được giảng viên xác nhận.

## Giao dịch đặt đơn Phase 6

Lưu giá gốc, phụ thu kích cỡ và giá mỗi phần topping ở thời điểm xác nhận. Thành tiền dòng = số ly × (giá gốc + phụ thu kích cỡ + tổng giá các phần topping mỗi ly). Giá dùng số nguyên VND. Định lượng lưu theo từng dòng đơn cho toàn bộ số ly. Ghi đơn và thu hồi giữ tồn chỉ thay đổi `reserved`, trạng thái giữ và dữ liệu đơn. Chưa phát sinh tiền, phiếu thu, hóa đơn, xuất kho, doanh thu, chi phí hay giá vốn.

## Chứng từ Phase 8

| Nghiệp vụ                      | Giao dịch đã xác nhận                  | Phiếu liên kết                              |
| ------------------------------ | -------------------------------------- | ------------------------------------------- |
| Thu tiền mặt trước phục vụ     | `CHARGE/CASH`                          | `IN/CUSTOMER_ADVANCE`                       |
| Hoàn tiền mặt trước pha chế    | `REFUND/CASH`                          | `OUT/CUSTOMER_REFUND`                       |
| Thử QR thành công hoặc hoàn QR | `CHARGE/DEMO_QR` hoặc `REFUND/DEMO_QR` | `IN/DEMO_COLLECTION` hoặc `OUT/DEMO_REFUND` |

Mỗi phiếu đi cùng một giao dịch xác nhận và số tiền phải khớp. Giao dịch QR thất bại được lưu để theo dõi, với 0 phiếu. Khi đối soát dòng tiền thật, loại các giao dịch có `payments.simulated = true` bằng liên kết `cash_vouchers.payment_id`. Cờ này cũng nhận diện khoản QR hoặc chuyển khoản demo từ trước khi có phân loại phiếu Phase 8. Các khoản thu tiền mặt trước khi hoàn thành là tiền nhận trước của khách.

Hoàn một phần trước pha chế giữ lịch sử đã thu và số còn có thể hoàn. Hủy kèm hoàn hết số dư ghi phiếu chi, audit có lý do, chuyển trạng thái và trả giữ trong cùng giao dịch. Giữ nguyên `on_hand` và giá vốn lịch sử. Phase 8 ghi 0 sự kiện doanh thu, COGS hay xuất kho từ các thao tác thanh toán và hoàn trước pha chế.

Dịch vụ `coffee_private.phase8_issue_invoice` được gọi trong giao dịch hoàn thành từ Phase 10. Dịch vụ kiểm tra trạng thái, thanh toán, tổng dòng món và đối chiếu lượng tiêu hao với công thức và lượng xuất. Mỗi đơn có một hóa đơn bất biến.

## Điểm tích hợp chi phí từ Phase 9

Khi ghi sổ phiếu nhập, giá trị nguyên liệu vào kho theo thành tiền đã làm tròn của từng dòng. Trả tiền nhà cung cấp là một giao dịch riêng. Phiếu nhập không tạo khoản chi hay chi phí tự động.

Khi bắt đầu pha chế, movement `OUT` lưu lượng và giá bình quân tại lúc xuất. Thành tiền xuất của mỗi dòng là lượng xuất nhân đơn giá snapshot, làm tròn đến đồng. `coffee_private.phase9_frozen_issue_cost(order_id)` trả tổng các dòng xuất đã lưu, hoặc `null` nếu chưa xuất. Giao dịch Phase 10 dùng tổng đã chốt để phân loại COGS hoặc WASTE. Đơn chỉ xuất một lần.

## Ghi sổ và đối soát Phase 10

- Nhân viên có quyền hoàn thành đơn từ `SERVED` khi đã thu đủ, chưa có giao dịch thu đang chờ và số lượng xuất khớp lượng đã tiêu hao cùng công thức lưu. Một giao dịch khóa đơn, chốt thời điểm hoàn thành, tạo hóa đơn nội bộ từ snapshot, ghi `REVENUE` và `COGS`, rồi ghi audit. Thời điểm hóa đơn và hai sự kiện trùng nhau. Giá vốn là tổng giá trị đã làm tròn của các dòng `OUT`. Gửi lại yêu cầu thành công trả trạng thái cũ và không ghi thêm chứng từ.
- Hủy sau pha chế cần ADMIN hoặc MANAGER xác nhận đã hoàn hết số dư và ghi lý do. Giao dịch ghi phiếu chi và `WASTE` theo giá xuất đã chốt. Các dòng giữ đã chuyển `CONSUMED` và tồn kho được giữ nguyên. Trước pha chế vẫn dùng nghiệp vụ trả giữ của Phase 8.
- Hoàn sau hoàn thành cho phép hoàn một phần hoặc hết số dư trong phạm vi quyền thu ngân. Mỗi khoản hoàn có phiếu chi, một điều chỉnh hóa đơn và một sự kiện `REVENUE_ADJUSTMENT` cùng ngày xác nhận. Đơn vẫn `COMPLETED`. Giữ hóa đơn gốc, COGS và tồn kho. Trường hợp nhiều khoản thu lịch sử hoặc thiếu chứng từ ghi nhận phải đối soát trước khi xử lý.
- Ngày **chi phí vận hành** là ngày ghi nhận chi phí. Phiếu chi vận hành là nghiệp vụ riêng khi thủ quỹ đã trả. Chi nhà cung cấp liên kết phiếu nhập đã ghi sổ. Có thể chi nhiều lần trong phạm vi số dư chứng từ. Ghi phiếu chi giữ nguyên các sự kiện chi phí và sổ kho. Phiếu `DEMO61-RESTOCK` tiếp tục chưa trả trừ khi có nghiệp vụ được cấp quyền sau này.
- Báo cáo dùng khoảng ngày bao gồm cả hai đầu theo `Asia/Ho_Chi_Minh`. Kết quả kinh doanh lọc ngày ghi nhận sự kiện. Với phiếu tiền của khách, ngày là ngày giao dịch xác nhận. Các phiếu chi khác dùng ngày ghi phiếu. Giảm trừ, hao tổn, chi phí và hoàn tiền hiển thị theo trị tuyệt đối và được trừ đúng một lần trong công thức tương ứng.
- Phạm vi **Thực tế** loại phiếu mô phỏng và sự kiện gắn đơn đã xác nhận thu mô phỏng. Phạm vi **Mô phỏng** chỉ gồm giao dịch và sự kiện đơn mô phỏng, không phân bổ chi phí vận hành hoặc khoản chi nhà cung cấp vào demo. Hai chế độ dùng cùng công thức, tách dòng tiền khỏi kết quả kinh doanh. Các dòng nguồn mang mã hóa đơn, đơn, phiếu, mã điều chỉnh hoặc các mã dòng xuất liên quan.
