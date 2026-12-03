# Hiên Cà Phê — Quản lý SQL Server

Giao diện quản lý bằng Windows Forms và C#, dùng project `HienCoffee.Staff` trên .NET Framework 4.7.2.

## Mở ứng dụng

1. Mở `Coffee-Management-System-WinForms.sln` trong Visual Studio 2022. Nếu nút **Start** chưa hiện tên project, bấm phải `HienCoffee.Staff` rồi chọn **Set as Startup Project**.
2. Nhấn **F5**. Bấm **Xem thử bảng điều khiển** để mở giao diện quản lý với dữ liệu mẫu. Để dùng dữ liệu SQL Server, chạy web và tạo tài khoản theo [hướng dẫn bản sao](../README.md), rồi bấm **Đăng nhập**.
3. Cuộn thanh bên trái để xem các nhóm đã mở sẵn.

Khi chuyển sang máy khác, cài workload **.NET desktop development** và targeting pack **.NET Framework 4.7.2**. Visual Studio khôi phục gói QRCoder qua NuGet khi build.

## Thao tác với dữ liệu mẫu

- Chọn **Bán hàng → Đơn hàng**, chọn `H-DEMO01` rồi bấm **Chi tiết**. Dùng các nút trên bảng đơn để tiếp nhận, thu tiền mặt và chuyển trạng thái đến **Hoàn thành**. Hóa đơn của đơn đã hoàn thành xuất hiện trong **Kế toán → Hóa đơn**.
- Chọn **Bán hàng → Bàn và QR** để thử mở hoặc đóng phiên mẫu. Thẻ của chế độ **Dữ liệu mẫu** chứa nội dung QR dùng để xem thử.
- Chọn **Kho → Phiếu nhập**, chọn `PN-MAU01` và bấm **Ghi sổ phiếu**. Xem dòng nhập tương ứng trong **Kho → Biến động kho**.
- Chọn **Báo cáo → Báo cáo tài chính** để xem và xuất CSV.

Thay đổi ở chế độ **Dữ liệu mẫu** tồn tại trong bộ nhớ đến khi đóng cửa sổ quản lý. Kết quả kiểm tra của bản sao nằm trong [PROGRESS.md](../PROGRESS.md).
