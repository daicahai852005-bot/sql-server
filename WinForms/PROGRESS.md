# Tiến độ WinForms

## Checkpoint 1 — Khung giao diện quản lý

- 03/12/2026. Nguồn đối chiếu là dự án web Hiên Cà Phê tại commit `631b2a54b617a546aa9a1ac8ca2a5df05ce262d0`.
- Người dùng tạo solution và project Windows Forms. Đã gắn project `HienCoffee.Staff` vào solution và dùng .NET Framework 4.7.2 theo project đã có.
- Đã dựng thanh điều hướng, tiêu đề Tổng quan, năm thẻ chỉ số và trạng thái trống của đơn gần đây bằng control WinForms. Đối chiếu màu và bố cục với ảnh `docs/phase4/dashboard-desktop.jpg` của bản web.
- Chạy Visual Studio 2022 MSBuild với `/t:Build /p:Configuration=Debug /p:UseSharedCompilation=false /nr:false`. Mã thoát 0 và có `HienCoffee.Staff.exe`.
- Mở form đã biên dịch ở ngoài màn hình, kiểm tra bố cục ở 1140 × 620 và 955 × 620, rồi xem ảnh kết xuất bằng `DrawToBitmap`. Cả hai kích thước qua kiểm tra ranh giới giữa điều hướng và nội dung.
- Còn chờ xem trực tiếp trong Visual Studio Designer và kiểm tra với các mức Windows display scaling. Các màn nghiệp vụ, xác thực và dữ liệu sẽ triển khai khi được yêu cầu.

## Màn đăng nhập nhân viên

- 03/12/2026. Đặt `LoginForm` làm màn hình đầu tiên. Dùng bố cục hai cột và ảnh `public/images/hien/coffee-hero.webp` từ bản web, chuyển ảnh sang JPEG để nhúng vào tài nguyên WinForms. Các control được khai báo trong Designer.
- Hai ô nhập hỗ trợ phím Tab, Enter và che mật khẩu. Nút **Đăng nhập** hiển thị thông báo khi thiếu thông tin hoặc khi xác thực chưa được kết nối. Nút **Xem thử bảng điều khiển** chuyển sang Tổng quan như một luồng xem trước.
- Chạy Visual Studio 2022 MSBuild với `/t:Build /p:Configuration=Debug /p:UseSharedCompilation=false /nr:false /nologo /v:minimal`. Mã thoát 0.
- Dùng PowerShell mở dialog của assembly đã biên dịch ở ngoài màn hình. Kiểm tra ảnh được tải từ resource, thứ tự Tab, nút mặc định Enter, che mật khẩu, báo thiếu từng trường, xóa mật khẩu khi gửi thử và kết quả mở Tổng quan. Kiểm tra bố cục ở 1120 × 680 và 850 × 525. Xem ảnh `DrawToBitmap` của cả hai kích thước trong các lượt thử.
- Còn chờ kiểm tra trực tiếp trong Visual Studio Designer, các mức Windows display scaling khác và xác thực thật.

## Điều hướng quản lý và màn Đơn hàng

- 03/12/2026. Dựng đủ 23 mục trong 7 nhóm theo `src/components/admin/navigation.ts` của bản web. Bản xem trước hiện danh sách của tất cả vai trò. Nhóm Tổng quan và Bán hàng mở sẵn. Các nhóm khác có thể mở bằng dấu cộng hoặc phím mũi tên.
- **Bán tại quầy** và **Cài đặt** giữ trạng thái **Phân hệ chưa mở** theo bản web. Các mục chưa dựng có thông báo riêng trong WinForms. **Đơn hàng** đã có màn riêng với bảng theo trạng thái, tab lịch sử và bộ lọc trên năm đơn mẫu trong bộ nhớ.
- Chạy Visual Studio 2022 MSBuild với `/t:Build /p:Configuration=Debug /p:UseSharedCompilation=false /nr:false /nologo /v:minimal`. Mã thoát 0.
- Dùng PowerShell mở form từ assembly đã build, đối chiếu và thử lần lượt 23 mục, kiểm tra tiền VND, hai tab và lọc mã đơn, bàn, thanh toán, trạng thái, ngày, sắp xếp. Phát hiện thẻ đơn chưa đủ cao ở 955 × 500 trong lượt đầu. Sau khi bổ sung cuộn dọc, đã kiểm tra lại ở 1140 × 660 và 955 × 500 và xem ảnh kết xuất.
- Còn chờ dựng các màn nghiệp vụ tiếp theo, kết nối dữ liệu và phân quyền.

## Thanh bên luôn mở

- 03/12/2026. Hiển thị sẵn 23 mục dưới 7 tiêu đề, bỏ dấu cộng và giữ tiêu đề các nhóm khi cuộn. Cửa sổ quản lý mở với thanh bên ở đầu danh sách.
- Build bằng Visual Studio 2022 MSBuild với `/t:Build /p:Configuration=Debug /p:UseSharedCompilation=false /nr:false /nologo /v:minimal`. Mã thoát 0. Kiểm tra điều hướng 23 mục, cả 7 nhóm luôn mở, cuộn được tới mục cuối, màn Đơn hàng và bố cục ở 1140 × 660, 955 × 500.

## Chi tiết đơn hàng

- 03/12/2026. Thêm hộp thoại WinForms đọc được trong Designer với danh sách món, tùy chọn, ghi chú, giá từng dòng, tổng VND, hai trạng thái riêng và lịch sử. Đơn mẫu chưa thu hiện hạn giữ nguyên liệu. Đơn mẫu đã hủy cho xem lý do và khoản hoàn mẫu.
- Mở từ thẻ **Đang xử lý** hoặc dòng được chọn trong **Lịch sử**. Dữ liệu là năm đơn tổng hợp trong bộ nhớ. Màn chi tiết dành cho xem thử.
- Chạy Visual Studio 2022 MSBuild với `/t:Build /p:Configuration=Debug /p:UseSharedCompilation=false /nr:false /nologo /v:minimal`. Mã thoát 0.
- Mở hộp thoại biên dịch ngoài màn hình qua liên kết và nút lịch sử. Kiểm tra đủ năm đơn, đúng mã, giá, trạng thái và lịch sử. Kiểm tra cuộn ở 660 × 485, xem ảnh kết xuất và chạy lại kiểm tra 23 mục điều hướng, hai tab và các bộ lọc.

## Quản lý bàn

- 03/12/2026. Dựng màn Quản lý bàn với 10 bàn mẫu B01–B10, tìm theo mã, bộ lọc trạng thái và phiên, hạn phiên và số đơn. Số đơn được tính từ bộ đơn mẫu đang dùng ở màn Đơn hàng.
- Thêm và sửa bàn trong phiên xem thử. Đối chiếu định dạng mã, từ chối mã trùng, yêu cầu xác nhận ngừng bàn và từ chối ngừng bàn còn đơn đang xử lý. Các màn và hộp thoại chỉnh được bằng Designer.
- Build Debug ban đầu gặp MSB3027/MSB3021 vì bản đang chạy trong Visual Studio giữ tệp exe. Build lại bằng Visual Studio 2022 MSBuild với `/t:Build /p:Configuration=Debug /p:UseSharedCompilation=false /p:OutDir=.../bin/PreviewVerification/ /p:IntermediateOutputPath=.../obj/PreviewVerification/`. Mã thoát 0.
- Mở bản build kiểm tra ngoài màn hình. Thử sáu chế độ lọc, tìm mã không phân biệt hoa thường, trạng thái trống, đổi dòng và cập nhật thẻ chi tiết, thêm mã B11, từ chối mã sai và trùng, từ chối ngừng bàn B03, xác nhận ngừng bàn B05 và đóng phiên mẫu. Kiểm tra bố cục 1140 × 660 và 955 × 500 và xem ảnh kết xuất. Chạy lại điều hướng, màn Đơn hàng và Chi tiết đơn.
- Việc phát hành và in mã QR và kết nối dữ liệu thật vẫn chờ triển khai.

## Mã QR bàn

- 03/12/2026. Thêm màn Mã QR dùng chung danh sách bàn với Quản lý bàn. Có mở, đổi, đóng và xem thẻ cho phiên mẫu. Phiên mới có hạn 4 giờ theo giờ Việt Nam. Bàn ngừng hoạt động và phiên còn đơn đang xử lý bị giới hạn thao tác theo quy tắc của giao diện gốc.
- Thẻ Hiên Cà Phê hiển thị mã bàn, hạn phiên và QR tạo bằng QRCoder 1.9.0. Mã chứa chuỗi HIEN-DEMO, dùng cho bản xem trước. Có nút sao chép, lưu PNG và xem bản in. Mọi thay đổi phiên chỉ tồn tại trong bộ nhớ của lần chạy app.
- Chạy Visual Studio 2022 MSBuild với `/restore /t:Build /p:RestoreSources=https://api.nuget.org/v3/index.json /p:Configuration=Debug /p:UseSharedCompilation=false`, xuất sang `bin/PreviewVerification` và `obj/PreviewVerification`. Khôi phục NuGet và build đều đạt, mã thoát 0.
- Kiểm tra mở phiên mới B01, hạn 4 giờ, xem thẻ B03, từ chối thao tác cho B06, kiểm tra nút mở lại ở bàn hết hạn, hủy thao tác đổi, đổi ra mã khác và đóng phiên. Kiểm tra trạng thái đồng bộ giữa hai màn và bố cục QR tại 955 × 500. Chạy lại màn Quản lý bàn, bảng đơn và điều hướng 23 mục.
- Đọc ảnh PNG sinh ra bằng bộ giải mã jsQR độc lập và đối chiếu đúng nội dung. Kết xuất thẻ in vào bitmap và xem ảnh màn hình. Chưa in giấy hoặc kiểm tra máy quét vật lý.

## Danh mục thực đơn

- 03/12/2026. Dựng màn **Thực đơn → Danh mục** và hộp thoại thêm, sửa cho phần quản lý WinForms. Dùng ba danh mục khởi tạo từ seed gốc là Cà phê, Matcha và Trà. Thay đổi tồn tại trong phiên xem thử.
- Tìm theo tiếng Việt có dấu hoặc không dấu, lọc theo Hoạt động hoặc Đã ngừng. Từ chối tên trống và tên trùng sau khi bỏ khoảng trắng hai đầu và so sánh không phân biệt hoa thường. Ngừng danh mục đang hoạt động yêu cầu xác nhận.
- Chạy Visual Studio 2022 MSBuild với `/restore /t:Build /p:Configuration=Debug /p:UseSharedCompilation=false`, dùng thư mục bản xem trước riêng. Khôi phục NuGet và build đạt, mã thoát 0.
- Thử đường dẫn Danh mục, tìm Cà phê bằng `ca phe`, tìm từ bắt đầu bằng Đ bằng chữ d không dấu, trạng thái trống, thêm, từ chối tên trùng, sửa tên, hủy sửa, xác nhận ngừng và lọc trạng thái. Xem ảnh kết xuất và kiểm tra ở 1140 × 660 và 955 × 500. Chạy lại điều hướng 23 mục và bảng đơn.
- Phạm vi WinForms tiếp tục là cổng quản lý. Trang khách thuộc phần web để mở từ điện thoại.

## Đồ uống

- 03/12/2026. Dựng màn **Thực đơn → Đồ uống** với bốn món mẫu theo seed và ảnh từ bản web. Danh mục và đồ uống dùng chung dữ liệu trong bộ nhớ. Khi đổi tên danh mục, đồ uống liên kết hiển thị tên mới.
- Tìm theo tên không dấu, lọc theo danh mục và trạng thái. Có hộp thoại thêm và sửa tên, danh mục, giá VND, mô tả, ảnh có sẵn, trạng thái và tình trạng phục vụ. Giá phải là số nguyên không âm. Tên trùng được kiểm tra trong cùng danh mục. Giá đơn mẫu cũ giữ nguyên khi sửa giá thực đơn.
- Chạy Visual Studio 2022 MSBuild với `/restore /t:Build /p:Configuration=Debug /p:UseSharedCompilation=false`, xuất sang thư mục xác minh riêng. Khôi phục gói và build đạt, mã thoát 0.
- Kiểm tra thêm và đổi tên danh mục, lọc danh mục và trạng thái, tìm tên không dấu, ảnh của cả bốn món, giá 0 và giá sai phạm vi, thêm món, tên trùng, sửa giá, hủy sửa và xác nhận ngừng món. Kiểm tra bố cục ở 1140 × 660 và 955 × 500, xem ảnh kết xuất hộp thoại. Chạy lại kiểm tra Danh mục, 23 mục điều hướng và giữ tổng tiền đơn mẫu sau khi sửa giá.
- Còn chờ màn kích cỡ, topping và kết nối dữ liệu thật.

## Kích cỡ và topping

- 03/12/2026. Thêm nút **Kích cỡ** trên từng đồ uống và màn **Thực đơn → Topping**. Dùng lại bố cục và hộp thoại nhập tên, giá hoặc phụ thu, trạng thái. Dữ liệu mẫu S, M, L và Trân châu, Thạch cà phê, Kem sữa lấy từ `supabase/seed_phase61_customization.sql` của dự án web.
- Hộp thoại sửa đồ uống có danh sách đánh dấu topping dùng kèm. Topping đã ngừng vẫn hiện trạng thái trong lựa chọn quản lý. Lưu đồ uống giữ các kích cỡ của món đó.
- Chạy Visual Studio 2022 MSBuild với `/restore /t:Build /p:Configuration=Debug /p:UseSharedCompilation=false`, xuất sang thư mục xác minh riêng. Khôi phục gói và build đạt, mã thoát 0.
- Thử thêm topping, từ chối tên trùng và giá âm, tìm không dấu, xác nhận ngừng và lọc. Thử thêm XL, sửa phụ thu M riêng trên Cà phê sữa, giữ nguyên kích cỡ của Bạc xỉu và giữ liên kết sau khi sửa món. Chạy lại điều hướng, màn Đồ uống, bố cục thu nhỏ và kiểm tra tổng tiền đơn mẫu giữ nguyên. Xem ảnh kết xuất hộp thoại Kích cỡ và Sửa đồ uống.
- Các thay đổi chỉ tồn tại trong phiên xem thử.

## Giao diện quản lý hoàn chỉnh cho bản mẫu

- 03/12/2026. Hoàn thiện 14 màn còn thiếu theo các phân hệ đã mở trong dự án web. Gồm Công thức, Nguyên liệu, Nhà cung cấp, Phiếu nhập, Biến động kho, Tồn kho, Hóa đơn, Phiếu thu, Phiếu chi, Chi phí, Doanh thu, Giá vốn, Lợi nhuận và Danh sách nhân viên. Thanh bên hiển thị 23 mục trong 7 nhóm. **Bán tại quầy** và **Cài đặt** giữ trạng thái **Phân hệ chưa mở** theo bản web.
- Bổ sung biểu đồ và chỉ số trên Tổng quan. Đơn hàng, tồn kho, chứng từ và báo cáo dùng chung dữ liệu trong bộ nhớ. Tách thanh toán khỏi doanh thu hoàn thành, ghi giảm trừ khi hoàn sau hoàn thành và giữ nguyên hóa đơn gốc. Hủy trước pha chế giải phóng lượng giữ. Hủy sau pha chế giữ dòng xuất đã ghi và phản ánh hao tổn. Báo cáo doanh thu, giá vốn và lợi nhuận lọc giao dịch theo phạm vi và xuất số tiền VND dạng số nguyên trong CSV.
- Khôi phục NuGet và build thành công bằng Visual Studio 2022 MSBuild với `/restore /t:Build /p:Configuration=Debug /p:UseSharedCompilation=false`, xuất sang `bin/StaffDemoVerification` và `obj/StaffDemoVerification`. Mã thoát 0.
- Mở luồng khởi động từ `Program.Main` qua `LoginForm` đến Tổng quan. Kiểm tra 23 mục, 14 bảng mới ở 1140 × 660 và 955 × 500, tìm tên tiếng Việt không dấu, lọc ngày và phạm vi, kiểm tra định dạng ngày và số VND trong CSV UTF-8. Xem ảnh kết xuất của Tổng quan, Phiếu nhập và Báo cáo lợi nhuận.
- Thử thêm nhà cung cấp và nguyên liệu, tạo phiên bản công thức, ghi sổ hai phiếu nhập, quy đổi 0,5 kg thành 500 g, từ chối kiểm kê dưới tồn giữ, ghi chi phí và chi theo chứng từ gốc. Thử đơn từ tiếp nhận đến hoàn thành, hoàn một phần, xem hóa đơn, hủy trước và sau pha chế, đối chiếu số tiền và tồn cuối. Chạy lại kiểm tra danh mục, đồ uống, ảnh, kích cỡ, topping, bàn, phiên QR, bản in QR và chi tiết đơn.
- Dữ liệu mẫu được tạo lại mỗi lần chạy. Đăng nhập thật, phân quyền, kết nối web/API và quét QR để mở trang đặt món thuộc lượt tích hợp riêng. Các phép kiểm tra dùng bản chạy WinForms. Visual Studio Designer và các mức Windows display scaling khác chưa được kiểm tra trong lượt này.
