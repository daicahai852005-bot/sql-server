# 02. Yêu cầu chức năng
| ID | Actor | Chức năng và nghiệm thu |
|---|---|---|
| FR01 | Khách | QR hợp lệ mở menu với đúng bàn; mã hết hiệu lực bị từ chối |
| FR02 | Khách | Xem/tìm/lọc menu, chi tiết, giá, còn hàng |
| FR03 | Khách | Chọn size, topping, đường, đá, ghi chú; tính lại giá server |
| FR04 | Khách | Giỏ thêm/sửa/xóa; số lượng nguyên dương; xem tổng |
| FR05 | Khách | Xác nhận đơn idempotent; kiểm tra đủ tồn, phiên bàn |
| FR06 | Khách/thu ngân | Thanh toán mô phỏng, thất bại không đổi sang paid |
| FR07 | Khách | Theo dõi đơn và xem hóa đơn nội bộ đúng phiên |
| FR08 | Admin | Đăng nhập, CRUD nhân viên, gán vai trò, khóa tài khoản |
| FR09 | Admin, quản lý | Quản lý danh mục, món, kích cỡ, topping, giá và trạng thái bán. Quyền quản lý công thức theo phân hệ kho. |
| FR10 | Admin, quản lý | Quản lý bàn, tạo/in QR, mở/đóng phiên |
| FR11 | Nhân viên | Realtime nhận đơn, lọc số bàn, chuyển trạng thái hợp lệ; POS thủ công |
| FR12 | Thu ngân | Lập hóa đơn, đối soát thanh toán, hoàn tiền có lý do |
| FR13 | Kho | CRUD NCC và nguyên liệu, đơn vị, cảnh báo tồn thấp |
| FR14 | Kho | Phiếu nhập/xuất/kiểm kê, định lượng; giữ tồn và xuất theo đơn |
| FR15 | Kế toán | Phiếu thu/chi, loại chi phí, đối soát; không trùng tiền thu |
| FR16 | Kế toán/quản lý | Báo cáo doanh thu, giá vốn, lãi gộp, chi phí, lãi mô phỏng; lọc ngày, xuất CSV |
| FR17 | Admin/quản lý | Cấu hình, nhật ký, dashboard số đơn và số tiền thu tách doanh thu |
## NFR
Mobile responsive, desktop thao tác nhanh, thông báo loading/error/empty; mục tiêu nội bộ 3 giây nhận đơn trong mạng ổn định (đo khi phase 11); reconnect refetch; không âm kho hoặc rò dữ liệu; dữ liệu mẫu tái lập. Không cam kết SLA chưa đo.

## Phạm vi đã triển khai trong Phase 5

- **FR01, FR02**. Khách xem danh mục và đồ uống đang hoạt động ở `/menu` mà không cần tài khoản. Có tìm kiếm tiếng Việt không dấu, lọc danh mục, ảnh, mô tả, giá nguyên VND, kích cỡ và topping. Món bị tạm ngừng phục vụ hoặc thiếu công thức hợp lệ hiển thị **Tạm hết**. Công thức và tồn khả dụng sẽ được kiểm tra khi triển khai đặt đơn.
- **FR09**. `ADMIN` và `MANAGER` hoạt động quản lý danh mục, đồ uống, ảnh, giá, kích cỡ, topping và liên kết dùng kèm. Đổi trạng thái qua xác nhận trong hộp thoại. Tên danh mục trùng sau khi bỏ khoảng trắng hai đầu và không phân biệt hoa thường bị từ chối. Món trùng tên trong cùng danh mục, kích cỡ trùng tên trong cùng món và topping trùng tên tuân theo khóa duy nhất hiện có. Phần quản lý công thức thuộc giai đoạn kho.
- **FR10**. `ADMIN` và `MANAGER` hoạt động quản lý mã bàn, mở, đổi hoặc đóng phiên, xem hạn và phát hành QR. Mỗi phiên kéo dài bốn giờ và mỗi bàn có tối đa một phiên mở. Ngừng hoạt động của bàn đóng phiên ngay. Mã sai, hết hạn hoặc đã đóng hướng dẫn khách liên hệ nhân viên và vẫn cho xem thực đơn.

Giao diện kích cỡ và topping đọc giá từ máy chủ. Lưu lựa chọn vào giỏ, đường, đá, ghi chú, tạo đơn và tính giá đơn thuộc FR03–FR05 ở Phase 6.

## Phạm vi đã triển khai trong Phase 6

- **FR03–FR04**. Khách có phiên QR hợp lệ chọn món, kích cỡ hợp lệ, số phần topping cho mỗi ly, ghi chú và số lượng. Đường hoặc đá theo công thức. Lựa chọn khác chỉ hiện khi có định lượng thay thế. Ghi chú được lưu để phục vụ. Định lượng lấy từ công thức và các lựa chọn đã cấu hình. Các cấu hình khác nhau thành dòng riêng. Giỏ cho sửa, xóa dòng, xác nhận trước khi xóa hết và hiển thị đúng bàn.
- **FR05**. Bước kiểm tra trả giá và tình trạng đủ tồn. Bước xác nhận kiểm tra lại phiên, món, lựa chọn và tồn. Giá thay đổi yêu cầu xác nhận lại. Gửi lặp cùng khóa và nội dung tương đương trả cùng đơn.
- **FR07**. Trang theo dõi hiển thị mã, món, bàn, tổng tiền và trạng thái đơn. Trong Phase 6, đơn mới chờ tiếp nhận, chưa thanh toán. Khách chỉ xem được đơn thuộc phiên còn hiệu lực.
## Phạm vi Phase 7

- **FR11.** Bảng đơn nhân viên hiển thị đơn đã lưu, giá và lựa chọn tại lúc đặt, trạng thái thanh toán độc lập, lịch sử thao tác và thông tin người xử lý. Có lọc theo mã đơn, bàn, trạng thái, thanh toán và ngày. Danh sách giới hạn 24 đơn mỗi trang.
- **FR05, FR07.** Tiếp nhận đơn QR trước khi thu tiền. Khách xem tiến độ và mốc thời gian trong đúng phiên QR. Hủy đủ điều kiện trả giữ tồn trong cùng giao dịch.
- **FR10, FR17.** Quản lý bàn phân biệt cờ hoạt động, phiên QR và số đơn theo nhóm. Dashboard lấy số đơn và phân bố trạng thái theo quyền. Tạo đơn POS thủ công và xử lý thanh toán thuộc phạm vi tiếp theo.
