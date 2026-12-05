# Biển Cà Phê — Quản lý SQL Server

Giao diện quản lý bằng Windows Forms và C#, dùng project `HienCoffee.Staff` trên .NET Framework 4.7.2.

## Mở ứng dụng

1. Mở `Coffee-Management-System-WinForms.sln` trong Visual Studio 2022. Nếu nút **Start** chưa hiện tên project, bấm phải `HienCoffee.Staff` rồi chọn **Set as Startup Project**.
2. Khởi động web theo [hướng dẫn bản sao](../README.md), nhấn **F5**, rồi chọn **Đăng nhập** bằng tài khoản nhân viên SQL Server.
3. Cuộn thanh bên trái để xem các nhóm đã mở sẵn.

Khi chuyển sang máy khác, cài workload **.NET desktop development** và targeting pack **.NET Framework 4.7.2**. Visual Studio khôi phục gói QRCoder qua NuGet khi build.

## Các màn quản lý

- **Tổng quan → Bảng điều khiển** có chỉ số doanh thu, tiền thực thu, đơn hàng, giá vốn và lợi nhuận gộp. Biểu đồ hiển thị doanh thu sau giảm trừ trong bảy ngày theo giờ Việt Nam.
- **Bán hàng → Đơn hàng** hiển thị ba cột **Chờ tiếp nhận**, **Đang pha chế** và **Đã phục vụ**. Hệ thống tự chuyển đơn sang pha chế khi thanh toán được xác nhận. Mở chi tiết để ghi nhận tiền mặt, đánh dấu đã phục vụ hoặc hoàn thành đơn. Đơn hoàn thành và đơn hủy nằm trong **Lịch sử**.
- **Bán hàng → Quản lý bàn** để thêm hoặc sửa bàn. **Bán hàng → Mã QR** để mở, đổi hoặc đóng phiên đang dùng trên điện thoại khách.
- **Thực đơn → Đồ uống** để sửa ảnh, giá và topping của món. Bấm **Kích cỡ** trên dòng của món để chỉnh các lựa chọn kích cỡ.
- **Thực đơn → Công thức** để xem và chỉnh định lượng món hoặc topping. **Kho → Phiếu nhập** để lập nháp, xem dòng nguyên liệu và ghi sổ. **Kho → Biến động kho** để tra cứu theo nguồn phát sinh.
- **Báo cáo → Doanh thu**, **Giá vốn** và **Lợi nhuận** có bộ lọc thời gian, phạm vi và nút xuất CSV.
- **Hệ thống → Quản lý tài khoản** dành cho admin. Danh sách có bộ lọc trạng thái, ô tìm theo tên hoặc email và cột nguồn tạo. Tài khoản nhân viên thấy các phân hệ theo vai trò đã gán. Dùng **Đăng xuất** trên thanh đầu trang để đổi tài khoản.

Kết quả kiểm tra nằm trong [PROGRESS.md](../PROGRESS.md).
