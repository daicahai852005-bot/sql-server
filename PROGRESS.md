# Tiến độ bản sao SQL Server

## Chuyển hệ thống sang SQL Server cục bộ

- 03/12/2026. Sao chép các tệp đã commit của web `631b2a5` và WinForms `13c88cc` vào hai thư mục con. Giữ nguyên hai thư mục dự án nguồn. Dùng 12 migration PostgreSQL và các script seed làm nguồn để tạo script T-SQL.
- Tạo database `HienCoffeeSqlServer` trên SQL Server `16.0.1000.6`, gồm 30 bảng nghiệp vụ, 2 bảng xác thực và 295 dòng seed ban đầu. Dùng Windows Authentication cho kết nối từ Next.js. Tài khoản WinForms được tạo cho bản sao và phân quyền tại API.
- Nối web khách và WinForms với SQL Server. Thử giao dịch đặt đơn và giữ tồn, gửi lại đồng thời bằng cùng khóa, ghi tiền mặt, xuất kho khi pha chế, hoàn thành, hóa đơn, giá vốn và hoàn tiền. Phiên QR dùng URL nội bộ đã kiểm tra.
- Kiểm tra các chức năng quản lý thêm và sửa danh mục, đồ uống, kích cỡ, topping, công thức, nhà cung cấp, nguyên liệu, kiểm kê, phiếu nhập, chi phí và phiếu chi. Xác minh quy đổi 0,5 kg thành 500 g, giữ phiên bản định lượng cũ, từ chối chi vượt số dư và gửi lại chỉ tạo một chứng từ chi phí.
- `npm run typecheck`, `npm run lint` và production build Next.js đều chạy thành công. Build Visual Studio 2022 MSBuild cho WinForms .NET Framework 4.7.2 thành công.
- Kiểm tra từ `Program.Main` đến đăng nhập WinForms, danh sách bàn SQL Server và bảng đơn thật. Chạy kiểm tra API qua địa chỉ LAN và dùng Chrome giả lập kích thước iPhone để thao tác từ QR qua giỏ hàng, xác nhận đặt món và đối chiếu đơn trong API nhân viên.
- Dữ liệu cloud, tài khoản Supabase, ảnh Storage và tác vụ hết hạn nền liên tục chưa chuyển vào bản sao. Chưa quét bằng camera điện thoại vật lý. Những chứng từ kiểm tra đã ghi được giữ trong database cục bộ. Tài khoản dùng trong kiểm tra được đánh dấu ngừng hoạt động sau mỗi lượt.

## Tương thích Windows PowerShell 5.1

- Lưu hai script khởi động dưới dạng UTF-8 có BOM để PowerShell 5.1 đọc đúng tiếng Việt. Kiểm tra email và độ dài mật khẩu trong script trước khi gọi Node. Độ dài sai sẽ được yêu cầu nhập lại.
- Dùng thông tin mạng .NET để tìm địa chỉ LAN. Nhận diện web bản sao đang chạy trên cổng đã chọn và dùng lại phiên hiện có.
- Đã kiểm tra phân tích cú pháp, dấu BOM, thông báo tiếng Việt, mật khẩu 11, 129 và 12 ký tự với đầu vào mô phỏng. Xác minh script nhận ra web thật trên cổng 3100. Kiểm tra cấu hình khởi động khi chọn IP tự động hoặc truyền IP bằng lệnh npm mô phỏng.

## Nhận diện cửa sổ đăng nhập SQL Server

- Thông báo “Đăng nhập chưa được kết nối” xuất hiện ở tiến trình WinForms cũ. Bản SQL Server dùng tiêu đề riêng **Hiên Cà Phê — Đăng nhập SQL Server** và bỏ thông báo xem trước đặt sẵn ở màn đăng nhập.
- Build Debug bằng Visual Studio 2022 MSBuild thành công. Đã mở và xác minh tiêu đề cửa sổ cùng đường dẫn tệp exe của bản sao. API trả trạng thái yêu cầu xác thực và SQL Server xác nhận tài khoản nhân viên đang hoạt động. Việc nhập mật khẩu được thực hiện trong cửa sổ ứng dụng.

## Điều hướng dọc trong WinForms SQL Server

- Chuyển 17 màn đã kết nối SQL Server sang thanh bên trái với 7 nhóm mở sẵn. Chọn mục trong thanh bên để tải màn tương ứng. Giữ các nút thao tác và nhịp làm mới Tổng quan, Bàn và QR, Đơn hàng.
- Build Debug bằng Visual Studio 2022 MSBuild thành công. Đã kiểm tra 17 màn với dữ liệu SQL Server ở 1130 × 680 và 860 × 510, chuyển mục nhanh khi đang tải và xem ảnh kết xuất màn Hóa đơn. Đã kiểm tra riêng kích thước cột mã hóa đơn, mã đơn và thời gian Việt Nam ở 860 × 510 trên bản build cuối.

## Dùng chung giao diện quản lý giữa hai chế độ

- Xem thử bảng điều khiển và đăng nhập cùng mở cửa sổ SqlStaffForm với 17 màn, thanh bên và bố cục bảng dùng chung. Chế độ xem thử đọc và thao tác trên dữ liệu mẫu trong bộ nhớ, hiển thị nhãn Dữ liệu mẫu và dùng thẻ QR mẫu.
- Build Debug và bản xác minh riêng đều thành công. Kiểm tra nút Xem thử qua điểm khởi động Program.Main với cấu hình API không dùng được. Cả 17 màn có dữ liệu, mở được hóa đơn mẫu và đóng mở được phiên QR mẫu.
- Đăng nhập qua API SQL Server bằng tài khoản xác minh. Đối chiếu 17 màn về cây điều hướng và các tiêu đề cột, xác nhận vẫn đọc được dữ liệu hóa đơn SQL Server trong cửa sổ dùng chung.

## Bố cục quản lý theo dự án cũ

- 03/12/2026. Dựng WinForms theo bố cục quản lý web Hiên Cà Phê, với thanh bên 7 nhóm mở sẵn và 23 mục. Tách Quản lý bàn và Mã QR, Phiếu thu và Phiếu chi, cùng các báo cáo Doanh thu, Giá vốn, Lợi nhuận và Tồn kho. Bán tại quầy và Cài đặt là các mục chờ.
- Bảng điều khiển đọc SQL Server qua API có xác thực. Doanh thu ghi nhận, tiền thực thu, đơn hàng, giá vốn và lợi nhuận gộp được hiển thị riêng. Biểu đồ dùng doanh thu sau giảm trừ trong 7 ngày theo giờ Việt Nam. Màn Đơn hàng có 5 cột trạng thái, lịch sử và bộ lọc. Màn hình quản lý mở sau khi đăng nhập, đã bỏ nút Xem thử bảng điều khiển khỏi form đăng nhập.
- Visual Studio 2022 MSBuild build Debug thành công. Next.js lint, typecheck và production build đều thành công. Đã thử đăng nhập qua nút Đăng nhập bằng tài khoản kiểm tra, duyệt 23 mục, kiểm tra số liệu bảng điều khiển, lịch sử và lọc đơn, danh sách bàn cho QR, báo cáo lợi nhuận và kích thước 860 × 510.
- Kiểm tra thẻ và chọn đơn ở 5 cột bằng dữ liệu kiểm tra trong bộ nhớ. Xác nhận API trả 401 khi chưa đăng nhập và ẩn số liệu tài chính, tồn kho với vai trò STAFF. Các tài khoản kiểm tra được khóa sau khi xác minh.
