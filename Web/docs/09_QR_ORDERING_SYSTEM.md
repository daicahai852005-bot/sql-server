# 09. QR gọi món

## Phát hành và sử dụng thẻ QR

1. Đăng nhập với tài khoản `ADMIN` hoặc `MANAGER` đang hoạt động. Trong **Quản lý bàn**, tạo bàn đang hoạt động với mã đã dán tại bàn. **Mã QR** là lối tắt để vận hành phiên.
2. Chọn **Mở phiên**. Phiên mới có hạn bốn giờ. Nếu phiên trước đã hết hạn, máy chủ đóng phiên cũ trong cùng giao dịch trước khi mở phiên mới.
3. Xem thẻ **Hiên Cà Phê** và đối chiếu mã bàn. Dùng **Tải PNG**, **In thẻ QR** hoặc **Sao chép** trước khi đóng hộp thoại. Sau khi đóng, dùng thẻ đã lưu đến hết hạn. Nếu cần cấp lại, chọn **Đổi mã QR**, xác nhận thu hồi ngay và thay thẻ đã in.
4. Khách quét bằng camera điện thoại. Link có dạng `https://coffee-management-system.vercel.app/menu?table=<opaque-token>`. Máy chủ tra hash, hạn, trạng thái phiên và bàn liên kết, sau đó đưa khách về `/menu` và hiển thị đúng mã bàn nếu hợp lệ.
5. Dùng **Đóng phiên** để thu hồi mã. Ngừng hoạt động của bàn cũng đóng phiên. Nếu đổi nhãn của bàn, phát hành thẻ mới để mã bàn in trên thẻ khớp với thực đơn. Khách có mã sai, quá hạn hoặc đã thu hồi vẫn xem thực đơn công khai và được hướng dẫn liên hệ nhân viên.

## Giới hạn của phiên khách

Mã bàn là nhãn của bàn vật lý. Mỗi lần mở hoặc đổi phiên dùng 32 byte ngẫu nhiên mã hóa Base64URL. PostgreSQL lưu SHA-256 của token. Cookie riêng cho khách lưu token đến hạn phiên, chỉ gửi cho đúng máy chủ và không đọc được qua JavaScript. Với production, cookie dùng HTTPS và tiền tố `__Host-`. Mỗi lần tải thực đơn, máy chủ xác thực lại cookie để áp dụng việc hết hạn hoặc thu hồi. Không đưa token vào phân tích truy cập. Khi cấu hình logging ở tầng chạy ứng dụng, bỏ hoặc che query `table`.

Phase 6 xác thực lại phiên ở bước kiểm tra, bước tạo đơn và mỗi lần lấy trạng thái. Giỏ cục bộ lưu ID để phân vùng, món đã chọn, khóa gửi đơn và mã định danh đơn gần nhất. Khi đổi bàn, đổi QR cùng bàn hoặc hết hạn, giỏ cũ bị bỏ. Cookie vẫn là cơ sở cấp quyền. Link theo dõi chỉ mở được trong phiên bàn của đơn. Phase 7 sẽ cập nhật trạng thái qua Realtime. Việc truy cập hóa đơn sau khi đóng phiên thuộc giai đoạn hóa đơn.
