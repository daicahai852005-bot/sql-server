# 10. Thanh toán
Mặc định mô phỏng, không nhập thông tin thẻ/credentials ngân hàng, không kết nối giao dịch thật. Có phương thức tiền mặt xác nhận bởi thu ngân hoặc QR/chuyển khoản demo hiển thị rõ "MÔ PHỎNG".
Order payment status suy ra từ giao dịch: UNPAID, PENDING, PAID, FAILED, PARTIALLY_REFUNDED, REFUNDED; tách khỏi order.status. Charge/refund có trạng thái PENDING/CONFIRMED/FAILED, key duy nhất. Đơn chỉ PAID khi thu xác nhận đủ tổng; khi fail cho retry key mới cho attempt mới.
Xác nhận thanh toán server kiểm số tiền/order, không nhận total client; atomic tạo payment và phiếu thu đúng một lần. Hoàn tiền kiểm quyền, lý do, tổng hoàn <= thu; xác nhận tạo phiếu chi hoàn tiền một lần, điều chỉnh doanh thu nếu đã hoàn thành. Giao dịch thất bại không thay tiền thu, doanh thu hoặc trạng thái PAID.
Hóa đơn nội bộ tạo khi COMPLETED, chốt mã/giá/qty/total; hiển thị chứng từ thanh toán riêng trước khi hoàn thành. Không gọi hóa đơn điện tử chính thức. Cổng sandbox nếu sau này được duyệt phải xác minh callback server, idempotency và đối soát.

## Luồng Phase 8

- Trên trang theo dõi, **QR mô phỏng** hiện mã QR chỉ chứa văn bản demo, kèm hai nút để thử kết quả thành công và thất bại. Một lần thử đã xử lý trả kết quả cũ khi gửi lại cùng khóa. Sau lần thất bại đã xác nhận, lần thử mới dùng khóa khác. Kết quả được lưu ngay trong một giao dịch, nên luồng này không giữ bản ghi chờ giữa hai yêu cầu. Trạng thái `PENDING` vẫn được hiển thị cho giao dịch cũ đang chờ đối soát.
- Khách chọn **Trả tiền mặt** để báo cho thu ngân. Lựa chọn không thu tiền và đồng hồ giữ tồn tiếp tục chạy. ADMIN, MANAGER hoặc CASHIER xác nhận sau khi nhận đủ tiền. Tiến độ đơn và trạng thái tiền được theo dõi riêng. Khi gặp lỗi mạng, chức năng thử lại gửi đúng nội dung và khóa của yêu cầu đang chờ kết quả.
- Đơn chưa pha chế có một khoản thu đủ tổng, chưa xuất nguyên liệu, có thể hoàn một phần. ADMIN, MANAGER hoặc CASHIER phải xác nhận khoản hoàn và nhập lý do. Nếu là tiền mặt, nhân viên xác nhận sau khi đã trả tiền cho khách. Mỗi khoản hoàn gắn với khoản thu gốc. Hoàn hết số dư đi kèm hủy đơn do ADMIN hoặc MANAGER phê duyệt. Số dư thay đổi yêu cầu xem lại trước khi xác nhận. Trường hợp lịch sử có nhiều khoản thu, đang đối soát hoặc đã xuất kho vẫn giữ dữ liệu và cần quy trình đối soát phù hợp.
- **Xác nhận thanh toán** và **Xác nhận hoàn tiền** hiển thị giao dịch, phương thức và mã phiếu. **Hóa đơn nội bộ** có mã riêng và chỉ đọc khi đã phát hành cho đơn hoàn thành hợp lệ. Dòng món, phụ thu, số lượng và tổng dùng snapshot đã lưu.

Interface `PaymentProvider` tại `src/lib/ordering/payment-server.ts` tách yêu cầu của khách khỏi thao tác ghi tiền. Phase 10.1 có thể thêm nhà cung cấp payOS tại đây. Cổng thật phải đối chiếu đơn, số tiền và chữ ký ở callback máy chủ, xử lý khóa lặp với cùng khóa hàng đơn và đối soát giao dịch với phiếu. Phương thức `DEMO_TRANSFER` cũ vẫn đọc được. Giao diện Phase 8 cung cấp QR mô phỏng và tiền mặt.

## Đối soát Phase 10

Tiền đã xác nhận trước hoàn thành là khoản nhận trước. Hóa đơn và ghi nhận doanh thu chỉ phát sinh trong giao dịch hoàn thành đơn đủ điều kiện. Hủy sau pha chế do quản lý xác nhận hoàn hết số dư, giữ nguyên xuất kho và ghi hao tổn. Hoàn sau hoàn thành giữ đơn ở trạng thái hoàn thành, liên kết phiếu chi với chứng từ điều chỉnh và giữ nguyên giá vốn gốc. Báo cáo dùng cờ `simulated` của giao dịch liên kết để tách thu chi mô phỏng khỏi dòng tiền thực tế. [Quy tắc sổ và nguồn chứng từ](04_ACCOUNTING_RULES.md#ghi-sổ-và-đối-soát-phase-10)
