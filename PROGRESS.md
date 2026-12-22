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

## Quản lý tài khoản WinForms SQL Server

- 03/12/2026. Thay mục danh sách nhân viên bằng Quản lý tài khoản dành cho admin. Thêm tìm kiếm, lọc trạng thái, email đăng nhập, ngày và nguồn tạo. Danh sách mặc định hiện tài khoản hoạt động. Kiểm tra dữ liệu cũ tìm được 19 tài khoản đã khóa khớp mẫu email xác minh, ghi nhãn theo mẫu email.
- Cấp tài khoản, sửa tên, email và vai trò, đặt lại mật khẩu, khóa và mở khóa qua API. Dùng bảng audit hiện có để ghi nguồn tạo và lịch sử thay đổi. Giữ hồ sơ liên kết chứng từ, chặn admin tự khóa hoặc tự bỏ quyền và thu hồi phiên sau các thay đổi đăng nhập. Thêm nút Đăng xuất và dùng quyền đọc API hiện có để lọc thanh điều hướng theo vai trò.
- Kiểm tra TypeScript, ESLint, production build Next.js và build Debug WinForms thành công. Kịch bản `node sqlserver/verify-accounts.mjs` xác minh tạo, sửa, đặt lại mật khẩu, khóa/mở khóa, đổi email admin, phân quyền, phiên hết hiệu lực, gửi lại đồng thời, từ chối lưu từ phiên bản cũ và audit trên SQL Server thật. Kịch bản dọn đúng các tài khoản do nó tạo.
- Kiểm tra bằng WinForms Debug việc tạo tài khoản từ nút thật, trường mật khẩu được che, nguồn tạo hiển thị, tìm/lọc tài khoản, đăng xuất và thanh bên khi đăng nhập với vai trò STAFF.

## Bảo vệ thông tin quản trị viên

- 03/12/2026. Bỏ dòng giới thiệu bên dưới tiêu đề đăng nhập và thu gọn bố cục. Màn quản lý tắt hai nút sửa và đặt lại mật khẩu khi chọn admin. API từ chối hai thao tác này với mọi tài khoản mang vai trò ADMIN.
- Build Debug WinForms, ESLint và production build Next.js kèm kiểm tra TypeScript thành công. Đăng nhập WinForms bằng tài khoản tạm, xác nhận dòng hướng dẫn đã bỏ, các nút của admin bị tắt và các nút tương ứng của nhân viên dùng được. Kiểm tra API trên SQL Server xác nhận chặn sửa và đặt lại mật khẩu của admin đang dùng và một admin khác, đồng thời kiểm tra hồi quy thao tác với tài khoản nhân viên.

## Nghiệm thu QR trên điện thoại thật

- 03/12/2026. Chuẩn bị bàn riêng `QRTEST-94617D` và mở phiên QR trên bản sao SQL Server. Máy phát triển dùng địa chỉ LAN `192.168.0.101:3100`.
- Xác minh URL QR trả HTTP 303 về thực đơn, cookie phiên nhận đúng bàn và Cà phê sữa hiển thị trong Chrome với kích thước iPhone 13. Đăng nhập WinForms và xác nhận màn Mã QR hiển thị phiên đang mở của đúng bàn kiểm thử.
- Đã nhận đơn `H-077EE326B16E440B` từ phiên QR bàn kiểm thử sau bước quét điện thoại. Đơn gồm Cà phê sữa, tổng 35.000 ₫, ghi chú `KIEMTHUQR` và yêu cầu trả tiền mặt.
- Xử lý qua các nút WinForms từ tiếp nhận, xác nhận thu tiền mặt, pha chế, chờ phục vụ, đã phục vụ đến hoàn thành. Xác nhận đơn nằm trong Lịch sử và hóa đơn `HD-H-077EE326B16E440B` xuất hiện ở Kế toán.
- Đối chiếu đúng mã đơn trong SQL Server. Có một hóa đơn 35.000 ₫, một phiếu thu 35.000 ₫, bảy dòng xuất kho, 0 lượng giữ còn hiệu lực, doanh thu 35.000 ₫ và giá vốn 11.205 ₫. Kiểm tra riêng bằng dữ liệu trong bộ nhớ xác nhận thẻ đã chọn dịch chuyển qua cả năm cột trạng thái của WinForms.

## Bố cục bảng đơn theo dự án cũ

- 03/12/2026. Bỏ thanh nút thao tác chung và dòng mô tả phía trên bảng đơn. Bảng đơn có vùng chuyển Đang xử lý/Lịch sử, bộ lọc và thẻ đơn với nút Xem để tiếp nhận hoặc Chi tiết đơn.
- Chi tiết hiển thị món, trạng thái, thanh toán, hóa đơn và lịch sử. Các nút tiếp nhận, chuyển bước phục vụ, hủy, thu tiền và hoàn tiền hiển thị trong chi tiết theo trạng thái và quyền hiện có.
- Visual Studio 2022 MSBuild build Debug thành công. ESLint, kiểm tra TypeScript và production build Next.js thành công. Đã mở đơn QR đã hoàn thành từ thẻ lịch sử để đối chiếu hóa đơn, kiểm tra bộ lọc ở kích thước 860 × 510 và thử nút tiếp nhận cập nhật tại chỗ bằng dữ liệu trong bộ nhớ.

## Đối chiếu các màn WinForms với dự án gốc

- 03/12/2026. Dùng các màn quản lý trong `src/components/admin` của dự án gốc và ảnh trong `docs/phase4`, `docs/phase5`, `docs/phase7` làm mẫu. Giữ các nhóm điều hướng mở sẵn. Danh sách dùng bộ lọc, thao tác từng dòng, trạng thái và phân trang theo nội dung từng màn.
- Đơn hàng có thẻ theo trạng thái, lịch sử, chi tiết và âm báo tùy chọn. Thực đơn có ảnh, kích cỡ và topping của từng món. Bàn và QR tách phần thông tin bàn khỏi vòng đời phiên. Công thức và phiếu nhập nháp tải trước nội dung đã lưu, kiểm tra phiên bản trước khi ghi. Biến động kho và tồn kho có nguồn phát sinh và số lượng đối chiếu.
- Doanh thu ghi nhận, tiền thu thực tế, giảm trừ, giá vốn và lợi nhuận được lấy riêng theo khoảng ngày Việt Nam. Các báo cáo có bộ lọc và xuất CSV. Danh sách nhân viên dùng bố cục gốc, bên cạnh màn Quản lý tài khoản dành cho admin đã yêu cầu trước đó. Bán tại quầy và Cài đặt hiển thị trạng thái chờ như dự án gốc. WinForms tự làm mới đơn qua API SQL Server.
- Visual Studio 2022 MSBuild Debug, ESLint, TypeScript và Next.js production build đều thành công. Đã mở 24 mục với tài khoản tạm trên SQL Server ở 860 × 510. Kiểm thử API trên SQL Server xác nhận phục vụ ảnh món ở thực đơn khách, liên kết topping, kích cỡ, số phiên bản công thức, sửa nháp và chặn xung đột tồn kho, bảy màn tài chính và hóa đơn của đơn QR đã ghi nhận. Đã chụp ba màn chính ở 1440 × 900 để đối chiếu bố cục. WinForms dùng điều khiển Windows và kiểu chữ hệ thống.

## Rút gọn đặt món, thanh toán và xử lý đơn

- 03/12/2026. Sửa vùng chữ bị cắt trên thẻ Nguyên liệu, Tồn kho, bộ lọc Chi phí và trạng thái trống của bảng đơn. Cột tên nguyên liệu và chứng từ được tính chiều rộng theo mã đang hiển thị.
- Thanh điều hướng WinForms bỏ Bán tại quầy và Danh sách nhân viên. Bảng đơn còn ba cột chiếm hết vùng nội dung, theo thứ tự Chờ tiếp nhận màu đỏ, Đang pha chế màu vàng và Đã phục vụ màu xanh. Các đơn cũ ở trạng thái Đã tiếp nhận hoặc Chờ phục vụ được đưa vào cột phù hợp để tiếp tục xử lý. Lịch sử vẫn gồm đơn hoàn thành và đơn hủy.
- Từ Giỏ hàng, nút Xác nhận đơn hàng kiểm tra giá và tồn kho qua máy chủ rồi mở trang Thanh toán. Khách xác nhận lại khi báo giá thay đổi. Trang Theo dõi đơn có tiến độ và liên kết xem chứng từ. Sau khi xác nhận tiền mặt hoặc QR trong chế độ thử thành công, SQL Server ghi phiếu thu, xuất nguyên liệu và chuyển thẳng đơn sang Đang pha chế trong cùng giao dịch. Doanh thu và hóa đơn được ghi khi hoàn thành đơn.
- Đã xóa 30 tài khoản đăng nhập khác trên database đang dùng, thu hồi 28 phiên và xóa 20 hồ sơ không có tham chiếu. Giữ 10 hồ sơ đã gắn với lịch sử ở trạng thái khóa. Xác nhận chỉ còn một tài khoản đăng nhập đang hoạt động, với vai trò ADMIN. Sau khi dọn vẫn có đủ 5 đơn và 3 hóa đơn hiện có.
- Build Debug WinForms, ESLint, TypeScript và production build Next.js thành công. Đã mở 22 mục WinForms và đo chiều cao các khung, chữ ở Nguyên liệu, Tồn kho và Chi phí. Đã thử trên database SQL Server tách biệt bằng kịch bản API tiền mặt và Chrome mô phỏng iPhone 13. Xác minh gửi lại chỉ có một khoản thu, thanh toán thất bại không chuyển trạng thái, thanh toán thành công chuyển thẳng sang pha chế, xuất kho đúng một lần, và hóa đơn chỉ xuất hiện khi hoàn thành.

## Bo góc điều khiển WinForms và sửa bảng Tồn kho

- 03/12/2026. Dùng chung nút bo góc cho các màn WinForms đang sử dụng, gồm thanh Đơn hàng, nút phân trang và các hộp thoại chỉnh sửa. Ô lọc, ô đăng nhập và trường nhập trong biểu mẫu dùng chung có khung bo góc. Đã kiểm tra chuyển tab bằng nút Đang xử lý và Lịch sử.
- Bảng Tồn kho giữ cố định cột Nguyên liệu khi cuộn ngang. Chiều rộng được tính theo chữ và số của dữ liệu, tên dài xuống dòng, mã và đơn vị đọc được trên cùng một dòng. Khi cửa sổ hẹp, cuộn ngang để xem các cột còn lại.
- Visual Studio 2022 MSBuild Debug thành công. Đã đo vùng chữ và chiều cao hàng ở 1440 × 900 và 860 × 510 với 18 dòng Tồn kho đọc từ SQL Server cùng một dòng mẫu trong bộ nhớ có mã, tên và số dài. Đã xác minh cuộn ngang giữ nguyên cột Nguyên liệu và đối chiếu ảnh chụp của bản Debug.

## Viền thao tác và nền trắng trong cột Đơn hàng

- Các thao tác trong bảng dùng nút bo góc có viền và màu nền riêng. Ô lọc dùng viền rõ và có khoảng đệm quanh điều khiển bên trong. Viền của nút bo góc nằm trong vùng vẽ để các cung tròn liền mạch.
- Nền trắng trong mỗi cột Đơn hàng kéo hết chiều cao. Giữa ô trống hiển thị thông báo, còn danh sách có đơn giữ thanh cuộn. Cửa sổ thấp có thể cuộn vùng cột để xem toàn bộ nội dung.
- Build Debug ở thư mục kiểm tra riêng thành công. Phiên Visual Studio đang mở giữ tệp chạy của thư mục Debug mặc định. Đã kiểm tra ảnh chụp màn Đơn hàng, Nguyên liệu và Đồ uống, đo bố cục ở 1440 × 900 và 860 × 510, thử cuộn cột có 24 đơn mẫu và dùng phím Space để kích hoạt nút thao tác trong bảng.

## QR gọi món qua HTTPS ngoài mạng LAN

- 04/12/2026. Dùng giao diện Next.js của bản sao SQL Server trên tunnel HTTPS. Địa chỉ Vercel dự kiến ghi trong tài liệu dự án cũ trả 404 ở `/menu`. WinForms gọi cổng 3100 cục bộ. Gateway chỉ chuyển tiếp tài nguyên và các API dành cho khách.
- Build production Next.js và kiểm tra gateway thành công. Trên database thử tách biệt, kiểm tra qua URL HTTPS với Chrome mô phỏng iPhone 13. Giỏ hàng mở thẳng Thanh toán, QR trong chế độ thử thất bại giữ nguyên đơn, thành công mở trang Theo dõi và chuyển sang Đang pha chế. Kịch bản API qua HTTPS đã kiểm tra tiền mặt, chặn ghi lặp, xuất kho và hóa đơn khi hoàn thành.
- Web hiện tại đã được khởi động ở chế độ production và nối với `HienCoffeeSqlServer`. Đã mở phiên QR cho bàn thử `QRTEST-94617D` và xác nhận đường dẫn HTTPS mở đúng bàn. Bước xác minh trên dữ liệu hiện tại chỉ đọc phiên, không phát sinh đơn thử. Quick Tunnel đang dùng địa chỉ tạm, có hướng dẫn cấu hình hostname cố định trong README.

## Dọn các lượt kiểm thử khỏi dữ liệu vận hành

- 04/12/2026. Giao dịch `Web/sqlserver/archive-demo-data.sql` đã xóa 2 món, 2 topping, 2 danh mục, 2 kích cỡ và 2 bàn trống của hai lượt kiểm thử V4423F96B và VE612B474. Đã đổi mã 11 nguyên liệu dạng DEMO61 sang mã nghiệp vụ. Các UUID, công thức và số dư kho được giữ để thực đơn và đối chiếu tồn tiếp tục hoạt động.
- Lưu dấu vết kiểm thử bằng sự kiện `TEST_RECORD_ARCHIVED` trong audit log. Màn đơn, bàn, kho, danh sách chứng từ và báo cáo vận hành loại các bản ghi đã đánh dấu. Đã lưu trữ 5 đơn thử, 4 phiếu nhập, 2 chi phí, 2 nguyên liệu, 3 nhà cung cấp và bàn QRTEST-94617D. Đã đóng phiên QR của bàn thử. Đơn B01 mã H-C0C77034512A45DC được giữ ngoài phạm vi dọn.
- Chạy thử có hoàn tác trước khi áp dụng. Sau áp dụng, xác nhận còn 4 món, 3 topping, 1 tài khoản và không còn mã nguyên liệu dạng DEMO61. SQL Server vẫn lưu đủ 4 hóa đơn, 12 phiếu thu chi và 4 phiếu nhập đã ghi sổ.
- Production build, ESLint và TypeScript thành công. Thử luồng đơn và dọn dữ liệu trên database riêng, xác nhận các báo cáo không tính chứng từ kiểm thử đã đánh dấu. Đã kiểm tra thực đơn vẫn giữ trạng thái bán, một chi phí đối chứng vẫn hiện và hồ sơ nguồn vẫn truy được trong SQL Server.

## Hiển thị tên nguyên liệu trong WinForms

- 04/12/2026. Bỏ dòng mã nguyên liệu trong cột Nguyên liệu ở hai màn Nguyên liệu và Tồn kho, gồm cả nội dung khi rê chuột. Tồn kho hiển thị đơn vị cùng số lượng. Mã nguồn dữ liệu vẫn dùng cho chỉnh sửa, kiểm kê và lịch sử.
- Build Debug bằng Visual Studio 2022 MSBuild thành công ở thư mục kiểm tra riêng. Đã kiểm tra giá trị ô, tooltip, mã dùng cho thao tác, đơn vị và cột tên cố định trên các bảng WinForms bằng dữ liệu trong bộ nhớ.

## Rà soát chức năng và giao diện bản SQL Server

- 04/12/2026. Rà bản Git d272aa0. Build Debug WinForms, ESLint, TypeScript, production build Next.js và kiểm tra gateway đều đạt. SQL Server cài được trên database mới. Bốn bộ verify-lan, verify-management, verify-accounts và verify-mobile đạt trên database kiểm thử, với hai script dùng cổng cố định được đổi cổng trong bản tạm. Bộ PostgreSQL giữ lại đạt 24 kiểm tra nền và 43 ca kiểm thử.
- Đã duyệt 22 mục WinForms ở 1440 × 900 và 860 × 510. Ở 860 × 510, bảng Quản lý bàn, Nguyên liệu, Biến động kho, Tồn kho và một số bảng chứng từ cần cuộn ngang. Mục Cài đặt hiện là màn giữ chỗ. Các trang khách được đo trên Chrome ở 320 × 568, 390 × 844 và 1440 × 900, không phát hiện tràn ngang hoặc ảnh lỗi trong các màn đã mở. Quy trình mua hàng được chạy thêm trong Chrome giả lập iPhone 13. Chưa kiểm lại trên thiết bị vật lý hoặc các mức DPI Windows khác.
- Lỗi chức năng đã xác nhận. Một đơn Đang pha chế cũ biến mất khỏi API danh sách và bảng xử lý khi có hơn 100 đơn mới hơn. Tài khoản MANAGER ghi được nguyên liệu và chi phí qua API dù WinForms và đặc tả giới hạn quyền. Đổi đá cơ sở từ 150 g sang 300 g nhưng đơn chọn Đá thường vẫn dùng 150 g. Phiếu nhập 3 g với đơn giá 1,5 ₫/g ghi tổng 5 ₫ nhưng lưu giá bình quân 1,5 ₫/g thay vì 1,66666667 ₫/g. Đơn tổng 0 ₫ tạo được, nhưng xác nhận QR trong chế độ thử lỗi 503 và đơn vẫn chờ.
- Địa chỉ khách công khai trả 200 khi mở thực đơn và 404 khi mở /admin. Lượt rà này chỉ ghi kết quả, các lỗi tái hiện được trên dữ liệu kiểm thử và chưa chỉnh mã.

## Sửa các lỗi xác nhận trong lượt rà soát

- 04/12/2026. Bỏ giới hạn 100 đơn trước khi lọc, giữ phân trang ở WinForms. Đã đối chiếu đơn Đang pha chế cũ và đầy đủ 105 đơn lịch sử mới hơn.
- Đồng bộ quyền ghi với WinForms và đặc tả. MANAGER có quyền sửa công thức. Ghi kho ngoài công thức giới hạn ADMIN và WAREHOUSE. Ghi chi phí và phiếu chi giới hạn ADMIN và ACCOUNTANT.
- Các lựa chọn đường, đá thay đổi theo tỷ lệ định lượng mới, giữ lựa chọn 0 và dữ liệu chốt của đơn cũ. Khi ghi sổ phiếu nhập, giá bình quân dùng thành tiền đã làm tròn từng dòng. Chặn bán đồ uống giá 0 và đặt đơn tổng 0 đồng. Đơn 0 đồng đã tồn tại có thông báo nghiệp vụ và có thể hủy.
- Bảng WinForms hẹp có cột Thao tác ghim bên trái khi cần. Bảng rộng giữ các nút riêng. Các bảng nhiều cột có hướng dẫn cuộn ngang và tiêu đề tự xuống dòng. Mục Cài đặt điều khiển âm báo của bảng Đơn hàng trong phiên đăng nhập.
- Build Debug WinForms, production build Next.js, ESLint, TypeScript và kiểm tra gateway đạt. Bốn kịch bản SQL Server gốc và ca hồi quy cho cả năm lỗi đạt trên database mới. Đã kiểm tra 22 màn WinForms ở 860 × 510 và 1440 × 900, mở menu thao tác, gọi nút gốc và kiểm tra âm báo đồng bộ hai chiều. Các phiếu, công thức và đơn đã ghi của database đang dùng không bị cập nhật trong đợt sửa mã này.

## Tên hiển thị Hển Cà Phê

- 04/12/2026. Đổi thương hiệu hiển thị trong WinForms và web, gồm đăng nhập, tên cửa sổ, trang khách, tiêu đề trình duyệt, thẻ QR, tên tệp tải xuống và nội dung QR trong chế độ thử.
- Build Debug WinForms, production build Next.js kèm kiểm tra TypeScript, ESLint và kiểm tra gateway đạt. Xác nhận tên mới ở màn đăng nhập, cửa sổ quản lý, thẻ QR WinForms và năm trang khách ở kích thước iPhone 13. Playwright Phase 4.1 và Phase 5 đạt 12/12.
- Địa chỉ QR công khai hiện trả HTTP 200 với tiêu đề của bản đang chạy trước lần đổi tên. Lượt này cập nhật mã nguồn và bản build WinForms.

## Phân quyền nhân viên WinForms và SQL Server

- 04/12/2026. Áp dụng sáu vai trò Admin, Quản lý ca, Pha chế/Phục vụ, Thu ngân, Nhân viên kho và Kế toán cho điều hướng, thao tác và API. Admin quản lý tài khoản. Quản lý ca hoàn thành đơn và xử lý hủy hoặc hoàn tiền. Thu ngân xác nhận tiền mặt. Pha chế cập nhật đến Đã phục vụ và đọc món, tùy chọn, ghi chú, trạng thái thanh toán. API bỏ số tiền, phiếu và hóa đơn khỏi danh sách, chi tiết và phản hồi chuyển bước cho vai trò Pha chế.
- Build WinForms Debug và production build Next.js trên bản cô lập đã đạt, kèm kiểm tra TypeScript, ESLint phần mã nguồn và gateway. Kiểm tra WinForms đủ sáu vai trò, đối chiếu quyền đọc/ghi API, thử luồng QR và xác nhận tiền mặt đến hóa đơn rồi hoàn tiền. Dùng hồ sơ và phiên trong database thử với 0 tài khoản đăng nhập, không phát sinh tài khoản trong database đang dùng.
- Đã build lại API tại thư mục dự án chính và khởi động dịch vụ bằng database hiện tại. Quick Tunnel cấp địa chỉ mới. Kiểm tra qua DNS công khai xác nhận thực đơn HTTPS trả 200, API nhân viên bên ngoài trả 404 và API nhân viên cục bộ yêu cầu đăng nhập. Đối chiếu chỉ đọc xác nhận database đang dùng vẫn có một tài khoản admin. Commit lưu cục bộ.

## Chuẩn bị đưa trang khách lên Vercel

- 04/12/2026. Xác minh quyền truy cập team Vercel `haideptrai2` và thực đơn dự án gốc trả HTTP 200. Trang khách của bản SQL Server cần chuyển tiếp đến gateway riêng trên Windows để đơn đến đúng WinForms.
- Sửa lỗi HTTP 500 khi gateway nhận link `/menu?table=…` qua HTTPS. Gateway đưa link đến API xác minh phiên bàn và trả về thực đơn theo kết quả của API.
- Kiểm tra `node --test sqlserver/public-gateway.test.mjs` và ESLint cho hai tệp đã sửa đều đạt. Kiểm tra cục bộ với ứng dụng SQL Server đang chạy xác nhận menu, giỏ hàng, thanh toán và theo dõi trả 200. Hai link QR sai trả 303, có cookie Secure và HttpOnly. Trang quản lý và API nhân viên qua gateway trả 404.
- Lượt chuẩn bị kết thúc khi còn chờ hostname HTTPS cố định của tunnel. Các kiểm tra này không tạo đơn hoặc xác nhận thanh toán.

- 04/12/2026. Tailscale Funnel chuyển HTTPS đến gateway khách cổng 3110. Triển khai cấu hình định tuyến trên project Vercel riêng `haideptrai2/hen-ca-phe-order`. URL production là `https://hen-ca-phe-order.vercel.app`. Web Next.js cục bộ đang chạy với URL này để WinForms cấp QR.
- Kiểm tra ngoài Internet xác nhận trang chủ, thực đơn, giỏ hàng, thanh toán, theo dõi đơn và tài nguyên Next.js tải được. QR sai trả 303 và cookie có Secure, HttpOnly. Yêu cầu gửi đơn thiếu phiên bàn trả 401. Trang đăng nhập, trang quản lý và API nhân viên qua Vercel trả 404. API nhân viên ở cổng nội bộ trả 401 khi chưa đăng nhập. Chưa tạo đơn thử qua Vercel trên dữ liệu đang dùng.

## Ảnh giỏ hàng và thực đơn 10 món

- 04/12/2026. Giỏ hàng lấy ảnh qua danh mục theo mã món và hiển thị ảnh cạnh tên, kích cỡ và topping. WinForms giữ ảnh đã lưu khi sửa thông tin món có ảnh ngoài danh sách ảnh dựng sẵn.
- Thêm Phin đen đá, Cà phê muối, Cà phê dừa, Cacao sữa đá, Trà sữa trân châu và Trà vải. Sáu món có công thức riêng cho S, M và L. Bổ sung 5 nguyên liệu, 2 topping Thạch dừa và Vải miếng. Phiếu mẫu PN-MAU-THUC-DON-10 ghi sổ 447.500 ₫ với 5 dòng nhập kho, chưa thanh toán. Giá, định lượng và giá nhập của món mới là thông số mẫu.
- Ảnh WebP ở Web/public/images/hien được tạo bằng ImageGen. Chỉ dẫn chung gồm một ly đặt giữa khung vuông, nền vữa kem, bàn đá màu be, ánh sáng cửa sổ, ảnh chân thực và không có chữ hay logo. Dấu hiệu nhận diện lần lượt là phin đen với đá, lớp kem muối, vệt cốt dừa, cacao nâu, trân châu đen và quả vải bóc vỏ.
- Kiểm tra transaction rollback, áp dụng và chạy lại kịch bản SQL đạt. SQL Server trả 10 món, sáu món mới có ba công thức và hai topping mỗi món. Đối chiếu phiếu có 5 dòng nhập kho và 0 phiếu chi. Next.js build, kiểm tra TypeScript, ESLint, test gateway và build Debug WinForms đạt.
- Kiểm tra Vercel tải đủ 10 món và sáu ảnh mới. Thử thêm Trà sữa trân châu kèm Thạch dừa vào giỏ với phiên bàn giả lập, kiểm tra ảnh sau khi làm mới và bố cục 320 px, 1366 px. Bài thử trình duyệt không tạo đơn hoặc thanh toán.

## Thanh toán qua payOS trong bản SQL Server

- 04/12/2026. Thêm kênh checkout payOS và webhook vào Web. SQL Server đối chiếu mã liên kết, tổng tiền và trạng thái với API payOS trước khi ghi phiếu thu. Khóa giao dịch ngăn mở thêm khoản thu cho cùng đơn. Khoản trả thiếu cần đối soát và giao dịch tới sau khi hủy không tự xuất kho.
- Áp dụng migration bảng liên kết payOS trên database Windows. Vercel trả 400 cho webhook thiếu chữ ký, còn payOS xác nhận webhook production đã đăng ký thành công. Bật tạo liên kết thanh toán sau khi người dùng đồng ý nhận tiền thật.
- Next.js build, TypeScript, ESLint và test gateway đạt. Test tích hợp trên database SQL Server tạm với payOS giả lập xác nhận tạo và mở lại cùng link, chặn tiền mặt, chữ ký sai, trả thiếu, webhook lặp, một phiếu thu, xuất kho và chuyển Đang pha chế. Doanh thu vẫn bằng 0 khi chưa hoàn thành đơn.
- Kiểm tra giao diện production ở kích thước điện thoại với đơn trong trình duyệt xác nhận có payOS và tiền mặt, QR trong chế độ thử đã ẩn. Lượt cấu hình không tạo link hoặc thu tiền thật. SQL Server vận hành có 0 liên kết và 0 khoản thu payOS sau kiểm tra.

## Quay về trang theo dõi từ payOS

- 04/12/2026. URL mới dùng `orderId` của Hển Cà Phê để tránh tham số `id` mà payOS thêm khi chuyển hướng. URL cũ tiếp tục mở đúng đơn nếu còn UUID ban đầu hoặc nếu mã giao dịch và link payOS khớp với đơn của phiên bàn hiện tại.
- Đã kiểm tra URL cũ với phiên đúng, thiếu phiên và mã link sai trong SQL Server cô lập. Query trả về từ trình duyệt không làm phát sinh khoản thu. Kiểm tra trình duyệt 390 px trên Vercel xác nhận URL mới và URL có hai tham số `id` mở trang tiến độ sau khi API báo đã thanh toán.
- Đối chiếu chỉ đọc trên SQL Server vận hành xác nhận đơn được báo lỗi đã hoàn thành và có đúng một phiếu thu payOS 40.000 ₫. Đã khởi động lại API với bản sửa.

## Chatbot trên trang khách Vercel

- 05/12/2026. Đưa trợ lý thực đơn cục bộ lên `https://hen-ca-phe-order.vercel.app/menu` bằng cách cập nhật máy chủ Next.js và gateway đang phục vụ địa chỉ này qua Tailscale. Project Vercel tiếp tục chuyển tiếp theo cấu hình wildcard hiện có. Không thay cấu hình QR hay webhook. Trợ lý dùng thực đơn công khai từ SQL Server, nhận diện câu hỏi tại máy chủ và không gọi OpenAI. Gateway chỉ chuyển tiếp POST của trợ lý và bỏ cookie trước khi gửi vào Next.js.
- Bản dựng riêng đã qua lint, typecheck, build và 7 ca kiểm thử trợ lý/gateway. Kiểm tra trên bản dựng riêng và URL Vercel xác nhận 10 món, chatbot và ảnh hoạt động, QR sai chuyển về thực đơn, đường dẫn nhân viên trả 404, đặt đơn thiếu phiên trả 401 và webhook payOS thiếu chữ ký trả 400. Edge 390 px trên URL Vercel kiểm tra hội thoại thật cùng giao diện giỏ hàng và nút payOS/tiền mặt bằng đơn giả lập. Không phát sinh giao dịch thanh toán.
- Giữ bản dựng trước khi cập nhật ở `Web/.sqlserver-logs/chatbot-before-20261205-014148`. Khi cần bật lại máy chủ, chạy `.\Run-PublicQr.ps1 -PublicOrigin https://hen-ca-phe-order.vercel.app -SkipBuild` từ thư mục bản SQL Server.

## Đổi tên hiển thị thành Biển Cà Phê

- 05/12/2026. Đổi tên trên trang chủ, thực đơn, chatbot, thẻ QR và các cửa sổ WinForms. Nút mở QR thanh toán trên trang khách hiển thị “Thanh toán qua QR code” và tiếp tục mở phiên thanh toán payOS. Mã định danh, địa chỉ QR và dữ liệu nghiệp vụ được giữ nguyên.
- Lint, typecheck, build web, 7 ca trợ lý/gateway và MSBuild WinForms đạt. Trên bản dựng riêng và Vercel, Edge ở chiều rộng 390 px xác nhận tên mới, giỏ hàng và yêu cầu mở payOS khi chạm nút QR. Kiểm thử dùng đơn giả lập. Bản dựng trước khi cập nhật được lưu tại `Web/.sqlserver-logs/chatbot-before-20261205-105807`.

## 07/12/2026 — Việt hóa lược đồ SQL Server

- Đổi tên cơ sở dữ liệu thành BienCaPhe. SQL Server có 33 bảng vật lý, 265 cột tiếng Việt không dấu và 51 khóa ngoại. Các view tương thích giữ tên truy vấn hiện có của API và ghi vào cùng các bảng vật lý.
- Migration chạy trong giao dịch. CHECK, cột tính toán và chỉ mục lọc phụ thuộc được tạo lại. Kiểm tra dữ liệu trước và sau cho kết quả trùng dấu băm SHA-256 trên cả 33 bảng. Bản sao lưu COPY_ONLY đã qua RESTORE VERIFYONLY WITH CHECKSUM.
- Bản SQL Server thử đã đạt các kịch bản verify-accounts, verify-management và verify-lan, gồm phân quyền, catalog, kiểm kê, chứng từ, QR, đặt đơn lặp, tiền mặt, hóa đơn và hoàn tiền. Ghi thử checkout payOS qua view trả được OUTPUT trong giao dịch rollback, không gọi payOS thật. Chạy lại migration thành công.
- npm run lint, npm run typecheck, npm run build -- --webpack và 7 kiểm thử gateway/trợ lý đạt. DBCC CHECKCONSTRAINTS không báo vi phạm. API production cục bộ đọc được 10 món từ cấu hình mặc định BienCaPhe.
- Báo cáo và ERD đã cập nhật tên vật lý. Từ điển dữ liệu khớp tên và thứ tự từng cột với sys.columns trên BienCaPhe.


## Đối chiếu quyền tài khoản WinForms

- 07/12/2026. Nhật ký xác nhận hai tài khoản mang tên Thu ngân và Kho được tạo với quyền Pha chế / Phục vụ. Sửa đúng hai quyền trong BienCaPhe, thu hồi phiên tương ứng và ghi nhật ký trong cùng giao dịch. Tài khoản Kế toán đã có đúng quyền. Sau khi sửa có một tài khoản hoạt động cho mỗi vai trò ADMIN, STAFF, CASHIER, WAREHOUSE và ACCOUNTANT.
- Form tạo tài khoản yêu cầu chọn vai trò. Cửa sổ quản lý hiển thị vai trò từ phiên đăng nhập.
- MSBuild Debug đạt. API bản production trên SQL Server tạm đã xác minh đăng nhập và quyền đọc hoặc từ chối theo vai trò. Hộp thoại WinForms từ assembly đã build từ chối bỏ trống vai trò và trả đúng mã Thu ngân, Kho, Kế toán. Kiểm tra thanh bên và nhãn vai trò đạt cho cả sáu vai trò bằng danh sách quyền API từ cơ sở dữ liệu tạm. Đã dọn cơ sở dữ liệu thử.


## Độ trễ khi chuyển mục trong WinForms

- 07/12/2026. Khi rời trang, WinForms hủy yêu cầu đọc đang chờ và chỉ áp dụng dữ liệu cho trang đang mở. Các thao tác ghi tiếp tục đi qua luồng xử lý tuần tự. Bật bộ đệm vẽ cho cửa sổ quản lý, cập nhật bố cục theo đợt và nạp các dòng bảng trước khi tính chiều cao theo nội dung.
- MSBuild Debug đạt. Đo trên WinForms với 250 dòng mẫu, trung vị của ba lượt nạp bảng giảm từ 457 ms xuống 68 ms. Khi API giả lập giữ yêu cầu Tổng quan 1.200 ms, chuyển sang Danh mục và hiển thị dòng mới giảm từ 1.422 ms xuống 436 ms. Kiểm tra số dòng, nội dung nhiều dòng, tooltip, nút hiện hoặc ẩn theo quyền và kích thước trang sau chuyển mục đều đạt.


## Hộp xác nhận thao tác WinForms

- 07/12/2026. Thay hộp Yes/No của màn quản lý bằng hộp thoại nền kem, viền bo góc và nút tiếng Việt theo thao tác. Bàn và mã QR, tài khoản, đơn hàng, tiền mặt và phiếu nhập dùng chung bố cục.
- MSBuild Debug đạt. Kiểm tra hộp đóng phiên B01 và thu tiền mặt bằng ảnh kết xuất. Các thử nghiệm xác nhận nút Quay lại được chọn mặc định, Enter và Esc đóng an toàn, nút chính trả kết quả đồng ý và thông báo dài xuống dòng. Dùng dữ liệu kiểm tra trong hộp thoại.


## Khôi phục CSS trên web khách

- 08/12/2026. Tái hiện lỗi mất CSS trên Vercel bằng WebKit mô phỏng iPhone. Các tệp CSS trả HTTP 200, nhưng bản Webpack còn chỉ thị Tailwind `@apply`, `@theme` và `@utility` do dự án chỉ cấu hình bộ nạp CSS của Turbopack. Dùng plugin Tailwind PostCSS 4.3.3 chung cho hai chế độ build. Loại thư mục lưu bản dựng SQL Server khỏi ESLint.
- Build Webpack và Turbopack từ thư mục kiểm tra đều đạt. CSS xuất ra có lớp lưới, nền và các kiểu đã biên dịch. Typecheck, ESLint ở chế độ báo lỗi và bảy kiểm thử gateway/trợ lý đạt.
- Thay bản Webpack ở máy Windows và khởi động lại gateway cục bộ. Kiểm tra Vercel trên WebKit iPhone 13 và Edge 1366 px xác nhận nền, font và bố cục của Thực đơn, Giỏ hàng và Thanh toán. Các ảnh thực đơn kiểm tra đều giải mã được. Mã QR giả chuyển hướng 303 như dự kiến. Không phát sinh đơn hoặc giao dịch trong lần kiểm tra.

## Hiển thị trang trước, cập nhật dữ liệu nền trong WinForms

- 18/12/2026. Các trang giữ nội dung đã hiển thị trong phiên đăng nhập. Chuyển mục sẽ hủy lượt đọc cũ và bắt đầu lượt đọc mới độc lập với khóa ghi. Dữ liệu trùng cả đường dẫn truy vấn và nội dung phản hồi sẽ không dựng lại bảng. Bảng đơn vẫn tự kiểm tra các thay đổi và thời hạn làm nổi bật đơn.
- Chỉ tải trước các mục có quyền khi rảnh gồm bàn, danh mục, đồ uống, topping, nguyên liệu và nhà cung cấp. Quản lý bàn và Mã QR dùng chung danh sách bàn. Sau thao tác ghi thành công, bỏ dữ liệu chuẩn bị trước. Khi người dùng bấm thao tác trong lúc tải, kiểm tra lại dữ liệu và yêu cầu chọn lại nếu bảng đã thay đổi.
- MSBuild Visual Studio 2022 build solution Debug và project Release thành công. Kiểm tra bằng WinForms ngoài màn hình với API HTTP cục bộ giả lập trễ 900 ms, sau khi chờ tải trước. Một lượt đo trước và sau cho Danh mục là 1.061 ms và 208 ms, Mã QR sau khi mở Quản lý bàn là 1.083 ms và 193 ms. Quay lại Danh mục hiển thị dữ liệu cũ trong 22 ms rồi nhận phiên bản mới. Đây là thời gian đến lúc bảng có dữ liệu, không phải thời gian truy vấn SQL Server thực tế.
- Kiểm tra đạt cho giới hạn quyền tải trước, giữ dòng khi dữ liệu không đổi, chuyển nhanh nhiều mục, lỗi và phục hồi API, từ chối thao tác trên dòng đã thay đổi, bấm lưu liên tiếp chỉ gửi một POST và chuyển mục khi đang lưu. Không ghi dữ liệu vào SQL Server thật. Không sửa web khách hoặc API.

## 18/12/2026 – Chặn thu trùng, thu hồi phiên và cải thiện tải thực đơn

- API kiểm tra payos_checkouts ở cả dạng bảng và view của lược đồ tiếng Việt. Nếu bật payOS mà thiếu đối tượng cần thiết thì dừng giao dịch. Khi đang chờ đối soát, chi tiết đơn không cho thu tiền mặt hoặc hủy đơn. Không thay đổi bảng, dữ liệu thật hoặc khóa thanh toán.
- WinForms xử lý 401 của phiên đã đăng nhập cả khi tải ngầm. Đóng màn hình và hộp thoại, hủy lượt đọc, giải phóng dữ liệu của phiên cũ và quay lại đăng nhập. Trang tĩnh kiểm tra phiên theo nhịp 6 giây khi có kết nối. Lỗi mạng và 403 của riêng một thao tác không buộc đăng xuất. Đổi tên CSV mặc định thành bien-coffee-<phân hệ>.csv.
- Gateway nén thực đơn và tài nguyên trước khi qua đường hầm. CDN lưu tệp Next bất biến theo mã băm và lưu ảnh công khai có sẵn trong 5 phút. Không lưu chung HTML, phiên, đơn hay thanh toán. Chuyển hướng QR gửi độ dài 0, giữ cookie và Location. Trang thực đơn đọc phiên song song với danh sách món, thử tải lại tối đa một lần trong 60 giây khi lỗi script trước khi khách tương tác và hiện liên kết tải lại nếu chờ lâu. Giữ các tệp tĩnh gắn mã băm của lần dựng trước trong đợt cập nhật này.
- Build Debug, Release, Next.js Webpack, TypeScript, ESLint và 9 kiểm thử gateway/trợ lý đạt. Trên SQL Server tạm với lược đồ Việt hóa, các bộ verify-accounts, management, lan, mobile đạt. Thử payOS giả lập gồm mở lại QR, yêu cầu tiền mặt, chữ ký sai, thiếu tiền và thông báo lặp. Một khoản thu, một phiếu thu, chuyển pha chế và xuất kho đúng. Thử riêng dữ liệu cũ đã có cả QR và yêu cầu tiền mặt, API từ chối thu tiền và hủy. Không thực hiện thanh toán thật. Báo cáo đối chiếu khớp, 0/17 nguyên liệu lệch. Đã dọn DB và thư mục thử.
- WinForms mở 118 lượt trang theo 6 vai trò và đăng xuất thành công. Thử khóa khi đang xem 4 dòng Danh mục, cả khi mở hộp thoại, form cũ bị giải phóng và yêu cầu đăng nhập lại. Các ca chuyển nhanh, giữ dòng, từ chối bấm vào dữ liệu cũ, bấm lưu hai lần, mất mạng và phục hồi đạt với API giả lập đã bổ sung GET session. Tên CSV được kiểm tra trong mã và bản biên dịch, chưa thao tác lưu file qua hộp thoại Windows.
- WebKit mô phỏng iPhone xác nhận phục hồi khi thiếu JS, không lặp tải lại khi lỗi kéo dài, không tự tải lại giỏ hoặc thanh toán. Đã cập nhật bản phục vụ Vercel qua cổng 3110 và API 3100, giữ bản dựng trước. Vercel trả HIT cho 23/23 tệp tĩnh trong lượt kiểm tra thứ hai. Năm lượt cuối từ QR không hợp lệ đến khi thấy món mất 0,90–2,01 giây. Một lượt trước đó vẫn mất khoảng 26 giây ở yêu cầu QR trước khi nhận trang, nên chưa thể loại trừ độ trễ gián đoạn trên đường truyền công khai.


## 19/12/2026 – Đơn đã phục vụ và tên thanh toán

- WinForms đóng chi tiết sau khi API xác nhận đúng mã đơn và trạng thái SERVED. Bảng đưa thẻ sang Đã phục vụ trước khi tải lại danh sách, chọn đúng trang, cuộn tới thẻ và bỏ riêng bộ lọc trạng thái nếu bộ lọc đó che đơn. Hủy hoặc lỗi vẫn giữ cửa sổ. Hoàn thành đơn vẫn là thao tác riêng.
- Liên kết payOS mới dùng nội dung BIEN kèm mã số giao dịch. Giữ nguyên liên kết cũ. Trang /payment nội bộ và công khai có tiêu đề Biển Cà Phê. Tên kênh trên trang do payOS lưu trữ cần chủ kênh kiểm tra trong my.payos.vn, chưa xác minh được tại đó.
- Biên dịch Debug và Release thành công. Trong thử nghiệm WinForms tách biệt, PREPARING và READY chuyển thành công đóng chi tiết, hủy và lỗi giữ chi tiết, bắt đầu pha chế vẫn tải lại, 28 đơn có lọc chuyển đến đúng thẻ ở trang 2. Kiểm thử payOS giả lập xác nhận nội dung, số tiền, URL quay lại và dùng lại liên kết. Không thu tiền thật khi thử.
- Next.js build --webpack, TypeScript, ESLint và 9 kiểm thử cổng công khai cùng trợ lý đạt. Áp dụng bản dựng trên máy chủ nội bộ khi không có đơn chờ thanh toán còn hạn, giữ bản cũ. Sau cập nhật, /api/menu và /payment đều trả 200 nội bộ và qua Vercel.


## 19/12/2026 – Nhãn phương thức QR

- Rút gọn nhãn thành QR trong chi tiết thu và hoàn tiền, các đơn mẫu và web. Cập nhật các bộ chọn kiểm thử và tài liệu. Mã phương thức, phân loại tiền thật và tiền thử, cảnh báo QR không thanh toán được và dữ liệu SQL giữ nguyên.
- Build WinForms Release và Debug đạt. Debug dùng thư mục riêng vì ứng dụng đang mở. Kiểm tra trên bản dựng xác nhận cả hai đơn QR mẫu vẫn thuộc chế độ thử, đơn thu tiền mặt không bị đánh dấu thử.
- Next.js build, TypeScript, ESLint, 9 kiểm thử cổng công khai và trợ lý đạt. Không chạy lại toàn bộ Playwright. Sau khi thay bản dựng web, API thực đơn nội bộ và trang thanh toán qua Vercel trả HTTP 200.


## 19/12/2026 – Đối soát khi cần hoàn tiền payOS

- Chi tiết đơn có một khoản thu payOS đã xác nhận còn dư hiển thị hướng dẫn đối soát thay cho các nút hoàn tiền mà API từ chối. Không thay đổi API, phân quyền, trạng thái đơn hay bút toán.
- Biên dịch Release và Debug thành công. Debug được dựng riêng vì ứng dụng đang chạy. Kiểm thử WinForms với dữ liệu giả đạt 9 tình huống hiển thị theo phương thức, trạng thái và vai trò cùng 6 tình huống chuyển đơn, hủy xác nhận, lỗi và phân trang. Không thực hiện giao dịch tài chính hoặc hủy đơn thật.


## 20/12/2026 – Cảnh báo tồn thấp trong bảng Nguyên liệu

- Dòng nguyên liệu đang hoạt động có tồn khả dụng bằng hoặc thấp hơn ngưỡng dùng nền đỏ nhạt, chữ đỏ đậm và nền đỏ đậm hơn khi được chọn. Bộ đếm, nhãn Tồn thấp và màu dùng chung điều kiện. Khi bảng tải lại và tồn khả dụng trên ngưỡng, dòng trở về màu mặc định.
- Build WinForms Debug (thư mục riêng do ứng dụng đang chạy) và Release đều đạt. Kiểm tra màu từng ô hiển thị bằng dữ liệu tạm ở dưới ngưỡng, bằng ngưỡng sau giữ hàng, trên ngưỡng, ngừng dùng, ngưỡng 0 và định lượng thập phân. Kiểm tra màu khi chọn, tải lại sau nhập hàng và dòng thường đều đạt. Không sửa dữ liệu SQL Server.


## 21/12/2026 – Bảng bị trắng sau khi đổi trang hoặc khôi phục cửa sổ

- Tái hiện trên WinForms với 21 dòng nguyên liệu. Sau khi khôi phục, bảng còn dữ liệu nhưng chiều cao chỉ còn 1 pixel. Tách việc sắp xếp cột khỏi lúc co giãn và yêu cầu vẽ lại khi bảng hiện ra. Dùng DockStyle.Fill cùng chiều cao tối đa theo nội dung, giữ kích thước tối thiểu của khung quản lý khi thu nhỏ.
- Build Debug và Release đạt. Kiểm thử tạm dùng vòng lặp Application.Run, dữ liệu giả qua HTTP cục bộ và đếm sự kiện CellPainting của tiêu đề lẫn ô dữ liệu. Đạt 28/28 lượt, gồm thu nhỏ và khôi phục Nguyên liệu, Tồn kho, Nhà cung cấp, Danh mục rồi đổi kích thước và quay lại Nguyên liệu 12 lần xen kẽ các trang khác. Không gửi lệnh ghi.
- Một lượt thử cũ dùng Application.DoEvents và ép kích thước khung về 0 bị hết thời gian. Kết quả 28 lượt trên dùng cửa sổ WinForms thu nhỏ và mở lại theo cách thông thường. Không thử với phiên đăng nhập thật.

## 21/12/2026 — Người ghi khi tự động xuất kho

- WinForms hiển thị “Hệ thống” ở Biến động kho khi loại là OUT và API trả về “—” ở cột Người ghi. Giữ nguyên tên nhân viên, các loại biến động khác và dữ liệu gốc.
- Build Debug và Release thành công trong thư mục tạm vì bản Debug đang chạy. Đạt 6/6 kiểm tra hàm hiển thị với OUT, IN và ADJUSTMENT, mỗi loại có tên và thiếu tên. Không thử trên phiên đang mở.

## 21/12/2026 — Biến động kho và người ghi phiếu nhập

- Bỏ cột nút ở riêng trang Biến động kho. Chuyển Chi tiết phiếu và Điều chỉnh liên kết sang liên kết trong ô Chứng từ và lý do, giữ điều kiện quyền kho. Ô xuất pha chế không gắn nút. Đo độ rộng theo mã chứng từ.
- Giữ tên nhân viên nếu có. Dòng IN và OUT không có người ghi hiển thị “Hệ thống”, bao gồm phiếu nhập tạo sẵn PN-MAU-THUC-DON-10. Điều chỉnh thiếu tên hiển thị “Chưa rõ”. Không sửa dữ liệu gốc.
- Build Debug và Release thành công trong thư mục tạm do bản Debug đang chạy. 19/19 kiểm tra cục bộ đạt với dữ liệu giả, gồm định dạng tên, tám cột dữ liệu, liên kết và sự kiện bấm, phân trang, đổi kích thước và nút ở bảng thường. Không gọi API hay ghi SQL Server. Chưa thử mở phiếu thật.

## 22/12/2026 — Chọn lại tiền mặt sau khi hủy QR

- Trang thanh toán tự kiểm tra QR khi quay về, khi lấy lại kết nối và khi bấm Làm mới trạng thái. Bỏ nút Kiểm tra với payOS. Giữ nút tiền mặt hiển thị và khóa trong khi QR còn chờ hoặc cần đối soát.
- API kiểm tra phiên bàn, mã liên kết, mã yêu cầu, số tiền và trạng thái do payOS trả về. Chỉ giải phóng liên kết đã hủy hoặc hết hạn khi chưa có giao dịch, chưa thu tiền và không cần đối soát. Ghi nhật ký PAYOS_LINK_RELEASED cùng giao dịch SQL. Mở lại QR dùng mã yêu cầu mới. Không dùng tham số trên URL làm bằng chứng thanh toán hoặc hủy.
- Đạt typecheck, lint, build Next.js webpack và 3/3 bài kiểm tra public-gateway. Thử trên SQL Server tạm với lược đồ tiếng Việt, payOS giả lập và Edge 390 × 844. Xác minh khóa tiền mặt với URL hủy giả, tự mở sau hủy, tạo QR mới, mở lại khi QR hết hạn, gửi yêu cầu tiền mặt, chặn QR sau chọn tiền mặt, kiểm tra phiên và chữ ký, chuyển thiếu, webhook lặp chỉ ghi một khoản thu và xuất kho. Không phát sinh giao dịch thật.
- Cập nhật dịch vụ nội bộ 3100/3110 sau khi kiểm tra không có đơn đang xử lý. Đã kiểm tra GET /payment và tệp JavaScript trả HTTP 200, cùng bản mới trên gateway và hen-ca-phe-order.vercel.app.

## 22/12/2026 — Hoàn nguyên liệu khi hủy lúc đang pha chế

- Theo xác nhận của chủ dự án, bản SQL Server coi PREPARING là còn có thể hoàn kho. Quy tắc này thay thế giả định đã tiêu hao của tài liệu gốc ở riêng trạng thái đó. READY và SERVED vẫn ghi WASTE. Đơn chưa thu chỉ nhả giữ.
- Hoàn kho và hoàn tiền trong cùng giao dịch, khóa đơn, đối chiếu từng dòng OUT với CONSUMED, lưu RETURN có khóa duy nhất, cập nhật lượng tồn và giá bình quân. WinForms hiển thị Hoàn kho, Tồn kho dùng xuất ròng. Báo cáo giá vốn và lợi nhuận tính cả WASTE_REVERSAL.
- Chỉ điều chỉnh một đơn cũ được xác nhận chưa dùng nguyên liệu. Giữ đủ bảy dòng xuất, ghi bảy dòng hoàn và một bút toán bù 11.840 ₫. Sau khi ghi, 7/7 nguyên liệu khớp sổ, hao tổn ròng 0 ₫ và số phiếu hoàn tiền không tăng.
- Đạt build web Next.js, typecheck, lint, 3/3 kiểm tra gateway. SQL Server tạm với API thật và đơn thử tiền mặt đạt hủy chưa thu, hủy đang pha, gọi đồng thời, gọi lại khác khóa, giữ hao tổn sau phục vụ, đối chiếu giá vốn và lợi nhuận, rollback khi lệch giữ tồn, và tính giá bình quân sau đổi giá. Đã cập nhật API cổng 3100 và gateway 3110.
- WinForms Debug và Release build ra thư mục tạm, kiểm tra hàm hiển thị loại biến động và người ghi ở cả hai bản. Không dừng WinForms đang mở, cần chạy lại trong Visual Studio để nhận giao diện mới.

## 22/12/2026 — Đặt món đồng thời và hiển thị đầy đủ dữ liệu quản lý

- Đưa giao dịch đặt món và giải phóng nguyên liệu quá hạn vào hàng đợi trước khi lấy kết nối ODBC. Dùng sp_getapplock theo giao dịch để phối hợp giữa các tiến trình dùng chung SQL Server. Giữ kiểm tra phiên, giá, khóa gửi lặp, định lượng và tồn khả dụng trong giao dịch.
- Bỏ các giới hạn TOP trong records.ts. Trả kết quả theo thứ tự cột, bổ sung khóa sắp xếp khi trùng tên. WinForms vẫn lọc, tính tổng và chia trang trên toàn bộ tập dữ liệu. Cho phép đọc phản hồi dài hơn giới hạn mặc định của JavaScriptSerializer. Chi phí tải và bộ nhớ tăng theo số dòng, chưa chuyển sang phân trang phía máy chủ.
- Thêm Web/sqlserver/verify-checkout-load.mjs. Chạy từ Web bằng node sqlserver/verify-checkout-load.mjs sau khi build. Cần SQL Server cục bộ, quyền tạo và xóa CSDL thử, sqlcmd và ODBC Driver 17. Bài thử tự tạo và dọn database riêng.
- Trên database tạm, đặt đồng thời đạt 3/3 và 6/6 bàn. Sáu yêu cầu cùng khóa nhận cùng đơn. Khi chỉ đủ một ly, một đơn thành công và năm yêu cầu nhận 409 OUT_OF_STOCK. Đối chiếu nguyên liệu đang giữ và kiểm tra hủy đơn giải phóng hết. Biến động kho khớp 350/350, danh mục 214/214, đồ uống 205/205, nhà cung cấp 313/313, nguyên liệu và báo cáo tồn đều 431/431. WinForms mở 22 mục ở ba kích thước, danh mục đủ 18 trang.
- Đạt TypeScript, ESLint, Next.js Turbopack và Webpack, WinForms Debug/Release, 9 kiểm thử gateway và chatbot. Chạy lại ma trận quyền 6 vai trò (360 trường hợp), nghiệp vụ quản lý, tiền mặt, hủy, hoàn kho, giá vốn, thanh toán giả lập và mất kết nối khi đặt đơn. Không tạo đơn hoặc thanh toán thật. Một lần kiểm thử ghép bị ngắt kết nối sau khi chờ tiến trình con, chạy lại sau khi nhường vòng lặp sự kiện đạt toàn bộ.
- Bài thử bổ sung đối chiếu 12.516 dòng biến động kho với SQL Server. Trình đọc C# giải mã đủ 12.516 dòng từ JSON dài 2.403.506 ký tự.
