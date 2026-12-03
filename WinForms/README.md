# Hiên Cà Phê — Quản lý

Giao diện quản lý bằng Windows Forms và C#, dùng project `HienCoffee.Staff` trên .NET Framework 4.7.2.

## Mở bản mẫu

1. Mở `Coffee-Management-System-WinForms.sln` trong Visual Studio 2022.
2. Nếu chưa có nút **Start** cho project, bấm phải `HienCoffee.Staff` trong **Solution Explorer** rồi chọn **Set as Startup Project**.
3. Nhấn **F5**. Tại màn đăng nhập, bấm **Xem thử bảng điều khiển** để vào Tổng quan.
4. Khi chuyển sang máy khác, cài workload **.NET desktop development** và targeting pack **.NET Framework 4.7.2**. Visual Studio khôi phục gói QRCoder qua NuGet khi build.

Bấm phải `LoginForm.cs` hoặc `Form1.cs` rồi chọn **View Designer** để chỉnh bố cục. Thanh bên đã mở sẵn các nhóm. Cuộn xuống để xem các mục phía dưới.

## Các luồng có thể thử

| Phân hệ | Thao tác mẫu |
| --- | --- |
| Tổng quan | Xem chỉ số, biểu đồ doanh thu thuần, đơn gần đây, phiên bàn và cảnh báo kho. |
| Bán hàng | Xem bảng đơn và lịch sử, xác nhận thu tiền mặt, xử lý đơn, hoàn tiền hoặc hủy. Quản lý bàn, phiên QR, lưu ảnh PNG và xem bản in thẻ QR. |
| Thực đơn | Thêm, sửa danh mục, đồ uống, kích cỡ, topping và định lượng. Trên từng đồ uống, bấm **Kích cỡ** để sửa phụ thu theo món. |
| Kho | Quản lý nguyên liệu và nhà cung cấp, lập và ghi sổ phiếu nhập, kiểm kê, đối chiếu biến động kho. |
| Kế toán | Mở hóa đơn nội bộ và phiếu thu, ghi chi phí và phiếu chi dựa trên chứng từ nguồn. |
| Báo cáo | Lọc doanh thu, giá vốn và lợi nhuận theo ngày, xem riêng giao dịch mô phỏng và xuất CSV. Đối chiếu tồn thực tế, tồn theo sổ và lượng đang giữ. |
| Hệ thống | Tra cứu tên, vai trò và trạng thái của hồ sơ nhân viên mẫu. |

- Trên **Đơn hàng**, bấm **Chi tiết đơn** của `H-DEMO01`. Chọn thao tác trong hộp thoại để tiếp nhận, thu tiền mặt và chuyển trạng thái đến **Hoàn thành**. Bạn có thể mở hóa đơn từ đơn hoặc từ mục **Kế toán → Hóa đơn**.
- Trên **Kho → Phiếu nhập**, chọn `PN-MAU01` và bấm **Ghi sổ nhập kho**. Tìm mã này trong **Biến động kho** để xem dòng nhập tương ứng.

## Phạm vi bản mẫu

Dữ liệu mẫu bắt đầu từ ngày 03/12/2026. Thay đổi được giữ trong bộ nhớ đến khi đóng ứng dụng. Đăng nhập thật, phân quyền và kết nối API chưa được tích hợp. Mã QR mẫu dùng để thử thẻ. Việc mở trang đặt món trên điện thoại cần tích hợp URL và phiên bàn của hệ thống web. **Bán tại quầy** và **Cài đặt** hiển thị trạng thái **Phân hệ chưa mở** theo dự án gốc.

Các lần build và kiểm tra được ghi trong [PROGRESS.md](PROGRESS.md).
