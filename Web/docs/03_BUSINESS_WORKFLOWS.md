# 03. Quy trình nghiệp vụ
## Bán hàng
```mermaid
flowchart TD
 A[Quét QR / POS] --> B[Kiểm tra bàn và giỏ]
 B --> C[Chốt giá và giữ tồn]
 C --> D[Thanh toán mô phỏng]
 D --> E{Thành công?}
 E -->|Không| F[Chờ thử lại hoặc hủy]
 E -->|Có| G[Tiếp nhận và pha chế]
 G --> H[Phục vụ]
 H --> I[Hoàn thành và ghi nhận]
```
Đơn tạo chờ tiếp nhận; máy quản lý nhận thông báo ngay, hiển thị trạng thái tiền riêng; chỉ tiến pha chế khi đã thanh toán theo luồng QR mặc định. POS cũng dùng quy trình chung. Chuyển trạng thái: PENDING → ACCEPTED → PREPARING → READY → SERVED → COMPLETED; CANCELLED từ trạng thái chưa hoàn thành có quyền và lý do. Không sửa ngược trạng thái. Sau hoàn thành dùng chứng từ điều chỉnh/hoàn tiền, không xóa.
## Kho
Tạo phiếu nhập nháp → kiểm hàng → xác nhận nhập (tồn và giá bình quân) → chứng từ chi nếu thực trả; nhập chưa trả theo dõi phải trả nội bộ. Hủy trước xác nhận không thay đổi kho. Phiếu đã xác nhận sửa bằng điều chỉnh.
## Ngoại lệ
- Đặt nhiều lần: cùng idempotency key trả lại đơn cũ, payload khác trả 409.
- Thiếu kho: từ chối cả đơn, không giữ một phần. Hủy trước pha chế giải phóng giữ tồn, hoàn tiền nếu đã thu.
- Hủy sau pha chế: ghi xuất thực tế, tổn thất nguyên liệu và hoàn tiền; không hồi tồn ảo.
- Đổi giá/công thức: chỉ ảnh hưởng đơn mới. Mất mạng: truy vấn lại snapshot khi reconnect, không gửi lại với key khác.
- Đã thu tiền chưa phục vụ: khoản nhận trước, chưa ghi doanh thu hoàn thành.
## Chứng từ
Đơn bán, giao dịch tiền, hóa đơn nội bộ, phiếu nhập/xuất kho, phiếu thu/chi và chứng từ điều chỉnh có mã duy nhất, ngày giờ, người thực hiện, liên kết nghiệp vụ.

## Đặt món QR trong Phase 6

1. Khách quét QR, chọn món và cấu hình. Giỏ tạm nằm trên trình duyệt và được gắn với ID phiên đã xác minh. Mỗi lựa chọn khác nhau có dòng riêng.
2. Máy chủ chuẩn hóa giỏ, kiểm tra tồn và gửi giá để khách duyệt. Khách xác nhận đúng báo giá mới nhất. Nếu mất mạng, dùng lại khóa của giỏ hiện tại để tìm đơn đã ghi.
3. PostgreSQL lưu đơn QR `PENDING` và giữ nguyên liệu trong một giao dịch. Màn hình xác nhận hiển thị mã đơn và nhãn **Chưa thanh toán**. Trạng thái này được suy ra từ giao dịch thanh toán hiện có.
4. Sau 15 phút, đơn QR vẫn `PENDING`, chưa thanh toán và chưa bắt đầu thanh toán đủ điều kiện hủy và hoàn phần giữ. Giao dịch giải phóng giữ lại đơn, dòng món, snapshot và audit. Đơn đã tiếp nhận hoặc có khoản thu đang chờ hay đã xác nhận không thuộc nhóm thu hồi tự động.
## Điều phối đơn ở Phase 7

| Trạng thái hiện tại | Thao tác |
|---|---|
| `PENDING` | Tiếp nhận sang `ACCEPTED`. Hủy nếu đủ điều kiện và có lý do. |
| `ACCEPTED` | Hủy nếu đủ điều kiện. Hạn giữ đơn QR tính từ lúc đặt. |
| `PREPARING`, `READY`, `SERVED` | Hiển thị trạng thái hiện có. Bước tiếp theo cần các giao dịch ở Phase 8–10. |
| `COMPLETED`, `CANCELLED` | Xem lịch sử theo quyền. |

Nhân viên gửi cả trạng thái đang xem và trạng thái đích. PostgreSQL khóa đơn, đối chiếu trạng thái mới nhất, xác minh điều kiện và ghi audit trong cùng giao dịch. Luồng trạng thái đầy đủ đi qua `PENDING → ACCEPTED → PREPARING → READY → SERVED → COMPLETED`. Bước pha chế của QR yêu cầu khoản thu xác nhận đủ. Hủy sau pha chế cần xử lý xuất kho, tổn thất và hoàn tiền.

Đóng hoặc đổi phiên QR khi còn đơn đang xử lý sẽ bị chặn. Ngừng hoạt động bàn cũng bị chặn khi bàn còn đơn chưa kết thúc. Phiên hết hạn theo đồng hồ vẫn mất hiệu lực cho khách. Nhân viên tiếp tục thấy đơn trong bảng xử lý. Có thể mở mã mới sau khi xử lý xong đơn hoặc job trả giữ đã hủy đơn đủ điều kiện.
