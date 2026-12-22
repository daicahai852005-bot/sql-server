# Biển Cà Phê với SQL Server

Bản sao độc lập dùng **Next.js cho web đặt món**, **C# WinForms cho nhân viên** và **SQL Server cho dữ liệu chung**. Trong bản sao, trình duyệt khách và WinForms gọi API Next.js. Máy chủ API kết nối SQL Server bằng Windows Authentication.

## Mở và chạy

1. Trong **SQL Server Management Studio**, kết nối `localhost` bằng **Windows Authentication**. Mở **Databases → BienCaPhe → Tables**. Các bảng chính dùng tên tiếng Việt không dấu, ví dụ dbo.donHang, dbo.thanhToan và dbo.nguyenLieu.
2. Mở PowerShell tại thư mục này. Tạo tài khoản quản trị đầu tiên bằng `.\New-Staff.ps1 -Email ban@hiencoffee.test`. Nhập mật khẩu từ 12 đến 128 ký tự khi PowerShell yêu cầu.
3. Chạy `.\Run-SqlCopy.ps1` và giữ cửa sổ PowerShell mở nếu lệnh khởi động web. Nếu web bản sao đã chạy, lệnh sẽ báo để bạn mở WinForms. Lệnh tìm địa chỉ IPv4 nội bộ và dùng cổng 3100. Có thể chỉ định địa chỉ bằng `-LanIp`.
4. Mở [solution WinForms](WinForms/Coffee-Management-System-WinForms.sln) trong Visual Studio, nhấn **F5**, rồi bấm **Đăng nhập** bằng tài khoản đã tạo. Cửa sổ đúng có tiêu đề **Biển Cà Phê — Đăng nhập SQL Server**.
5. Trong thanh bên, chọn **Bán hàng → Mã QR**, chọn một bàn rồi bấm **Mở hoặc đổi QR**. Điện thoại cùng Wi‑Fi mở camera để quét mã. Sau khi đặt món, xem đơn trong **Bán hàng → Đơn hàng**. Màn này làm mới định kỳ và có nút **Tải lại**.

WinForms mặc định gọi `http://127.0.0.1:3100/`. Nếu đổi cổng, đặt biến `HIEN_STAFF_API` cho phiên Visual Studio đang dùng. Lệnh web phát địa chỉ LAN để điện thoại dùng trong buổi demo. Ở máy khác, kiểm tra máy chạy web và điện thoại truy cập được nhau trên mạng nội bộ.

## Quét QR bằng Internet, kể cả khi điện thoại dùng 4G/5G

Trang khách chính thức chạy tại [hen-ca-phe-order.vercel.app](https://hen-ca-phe-order.vercel.app/menu). Vercel chuyển yêu cầu qua Tailscale Funnel vào gateway khách ở cổng 3110. WinForms và API nội bộ dùng cổng 3100. Cả hai đọc cùng dữ liệu SQL Server. Trợ lý trên trang Thực đơn nhận diện câu hỏi trên máy chủ và tra giá, cỡ, topping từ thực đơn công khai. Trợ lý không cần OpenAI API key và không nhận cookie của phiên bàn.

Sau khi bật lại Windows, kiểm tra Tailscale đang kết nối và Funnel vẫn trỏ vào cổng 3110 bằng `tailscale funnel status`. Nếu cấu hình Funnel chưa chạy, dùng `tailscale funnel --bg 3110`. Từ thư mục bản sao SQL Server, bật web và API bằng lệnh sau. Giữ cửa sổ PowerShell mở.

```powershell
.\Run-PublicQr.ps1 -PublicOrigin https://hen-ca-phe-order.vercel.app -SkipBuild
```

Bỏ `-SkipBuild` nếu chưa có bản build Next.js. Nếu API nội bộ đang chạy từ một cửa sổ PowerShell khác, dừng phiên đó trước khi chuyển sang lệnh trên. Để cập nhật thẻ đã in, mở **Bán hàng → Mã QR** trong WinForms rồi tạo hoặc đổi mã của bàn cần dùng.

### Kết nối trực tiếp bằng Cloudflare Tunnel

1. Cài [Cloudflare Tunnel](https://developers.cloudflare.com/tunnel/downloads/) hoặc đặt `cloudflared.exe` vào `Web\.sqlserver-logs`. Khi chuyển từ web LAN, dừng cửa sổ đang chạy `Run-SqlCopy.ps1` để giải phóng cổng 3100.
2. Chạy `.\Run-PublicQr.ps1`. Lệnh build và khởi động Next.js production, đọc SQL Server hiện tại và in địa chỉ HTTPS cho khách. Giữ tiến trình và máy Windows đang bật. Nếu đã có bản build mới nhất, có thể dùng `-SkipBuild`.
3. Trong WinForms, mở **Bán hàng → Mã QR** rồi mở phiên mới hoặc đổi mã của bàn để in lại. Mã cũ đã in chứa địa chỉ LAN hoặc địa chỉ cũ. Khách đi từ **Giỏ hàng → Xác nhận đơn hàng → Thanh toán → Theo dõi đơn**. Thu ngân xác nhận tiền mặt trên WinForms. QR thanh toán vẫn dùng mô phỏng.

Cổng 3100 chỉ lắng nghe trên máy chạy WinForms. Tunnel dùng cổng chuyển tiếp cục bộ 3110, chỉ chuyển tiếp trang khách, tài nguyên công khai và API đặt món. Trang và API quản lý không được chuyển tiếp.

Quick Tunnel cấp địa chỉ tạm thời và có thể đổi tên miền khi khởi động lại. Muốn in thẻ QR cố định cho quán, cấu hình hostname HTTPS với một tunnel được quản lý, trỏ dịch vụ về `http://127.0.0.1:3110`, rồi chạy `.\Run-PublicQr.ps1 -PublicOrigin https://goimon.tenmiencuaban.vn`. Xem [Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) và [cấu hình hostname](https://developers.cloudflare.com/tunnel/get-started/).

## Nhận chuyển khoản qua payOS

Mặc định, nút QR chỉ dùng để thử nghiệm và không thu tiền thật. Để bật nhận tiền thật, tạo kênh Website trên payOS và nhập ba khóa `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` vào `Web/.env.local` trên máy Windows. Áp dụng [install-payos.sql](Web/sqlserver/install-payos.sql) bằng lệnh sau từ thư mục dự án.

```powershell
sqlcmd -S "lpc:localhost" -d BienCaPhe -E -C -b -i .\Web\sqlserver\install-payos.sql
```

Đăng ký webhook `https://hen-ca-phe-order.vercel.app/api/payments/payos/webhook` trong kênh payOS. Đặt `PAYOS_ENABLED=1` sau khi webhook được xác minh, rồi khởi động lại API với địa chỉ Vercel. Khách chọn trang thanh toán payOS hoặc trả tiền mặt. Khi đã mở liên kết payOS của một đơn, API chặn thu thêm bằng phương thức khác. Khi khách quay lại, trang thanh toán tự kiểm tra với máy chủ. Nếu payOS xác nhận liên kết đã hủy hoặc hết hạn và chưa có giao dịch, khách có thể chọn tiền mặt hoặc mở QR mới trong hạn giữ món. Nút **Làm mới trạng thái** cũng kiểm tra lại QR đang chờ.

Sau khi payOS xác nhận đủ tiền, SQL Server ghi phiếu thu và chuyển đơn còn giữ nguyên liệu sang **Đang pha chế**. Doanh thu và hóa đơn phát sinh khi hoàn thành đơn. Khoản trả thiếu hoặc tới sau khi đơn đã hủy cần đối soát. Phiên bản này ghi nhận thu qua payOS, còn thao tác hoàn tiền payOS cần xử lý bên ngoài WinForms.


## Quản lý tài khoản

Đăng nhập bằng admin và mở **Hệ thống → Quản lý tài khoản** để thêm tài khoản, quản lý thông tin nhân viên và khóa hoặc mở khóa tài khoản. Màn này hiển thị họ tên, email và vai trò của tài khoản admin ở chế độ chỉ đọc. Thao tác đặt lại mật khẩu dành cho tài khoản nhân viên. Danh sách mặc định hiển thị tài khoản hoạt động. Chọn **Đã khóa** hoặc **Tất cả** để xem các tài khoản cũ. Cột **Nguồn tạo** ghi nơi tạo và người tạo khi có nhật ký. Các email kiểm thử cũ được đánh dấu theo mẫu đã dùng trong các kịch bản xác minh.

Admin và nhân viên dùng chung cửa sổ WinForms. API cấp danh sách phân hệ theo vai trò và kiểm quyền trên từng yêu cầu. Chỉ admin mở được toàn bộ mục quản lý, gồm cả quản lý tài khoản. Khi đổi email, vai trò, mật khẩu hoặc khóa tài khoản, các phiên hiện tại của tài khoản đó được thu hồi. Khóa tài khoản giữ liên kết với đơn hàng và chứng từ.

Khi thêm tài khoản, chọn vai trò theo công việc trong **Hệ thống → Quản lý tài khoản**.

| Vai trò | Quyền trong bản SQL Server |
|---|---|
| Quản trị viên | Toàn bộ phân hệ, gồm quản lý và phân quyền tài khoản. |
| Quản lý ca | Bàn và QR, thực đơn và công thức, xem kho và báo cáo, hủy hoặc hoàn tiền, hoàn thành đơn sau phục vụ. |
| Pha chế / Phục vụ | Xem đơn, món, tùy chọn và trạng thái thanh toán. Chuyển sang pha chế khi đủ điều kiện và xác nhận đã phục vụ. |
| Thu ngân | Xem đơn và hóa đơn, ghi nhận tiền mặt khi khách đã yêu cầu. |
| Nhân viên kho | Nhà cung cấp, nguyên liệu, phiếu nhập, kiểm kê, biến động kho và đối chiếu tồn. |
| Kế toán | Hóa đơn, phiếu thu chi, chi phí, báo cáo tài chính và đối chiếu tồn kho. |

Đơn đã phục vụ do quản lý ca hoặc admin hoàn thành để lập hóa đơn và ghi nhận doanh thu. Admin hoặc quản lý ca thực hiện hoàn tiền kèm lý do.

## Dữ liệu và chức năng của bản sao

- Tạo các bảng nghiệp vụ trong SQL Server cùng tài khoản và phiên nhân viên cục bộ. Dữ liệu khởi tạo dùng seed của dự án. Mật khẩu nhân viên được băm và các mã phiên được kiểm tra quyền ở API.
- Khách dùng giao diện web hiện có để xem thực đơn, tạo báo giá, đặt món và theo dõi đơn. SQL Server lưu đơn, dòng món, giá, định lượng và lượng giữ cho từng đơn qua một giao dịch.
- WinForms quản lý bàn, mã QR, xử lý đơn, ghi nhận tiền mặt, hoàn tiền và hóa đơn nội bộ. Có thao tác lưu danh mục, đồ uống, kích cỡ, topping, định lượng, nhà cung cấp, nguyên liệu, kiểm kê, ghi sổ phiếu nhập, chi phí và phiếu chi. Thanh bên theo nhóm của giao diện quản lý cũ. Báo cáo **Doanh thu**, **Giá vốn** và **Lợi nhuận** có bộ lọc thời gian, phạm vi thực tế hoặc mô phỏng và xuất CSV. Màn **Tồn kho** đối chiếu số liệu tồn và giữ hàng.
- Ở chế độ thử nghiệm, bản sao dùng giao dịch QR của web. Web quản trị viên cũ, tài khoản Supabase, ảnh tải lên Storage và dữ liệu thật trên cloud nằm ngoài cấu hình bản sao SQL Server. Dữ liệu mẫu và người dùng kiểm tra nằm trong database cục bộ.
- Đơn hết thời hạn giữ được xử lý khi tải bảng đơn, đổi phiên, đặt món hoặc đọc trạng thái. WinForms chủ động làm mới tab đơn. Công việc hết hạn định kỳ khi hệ thống hoàn toàn vắng yêu cầu chưa được chuyển sang SQL Server Agent.

## Cài trên máy khác

Yêu cầu SQL Server với Windows Authentication, ODBC Driver 17 for SQL Server, Node.js 24, Visual Studio 2022 và targeting pack .NET Framework 4.7.2.

Trong thư mục `Web`, chạy `npm.cmd ci`. Từ cùng thư mục, dùng lệnh dưới đây trên SQL Server đã sẵn sàng để tạo database thử nghiệm còn trống.

```powershell
sqlcmd -S "lpc:localhost" -E -C -b -f 65001 -i .\sqlserver\install.sql
sqlcmd -S "lpc:localhost" -E -C -b -d BienCaPhe -i .\sqlserver\install-payos.sql
sqlcmd -S "lpc:localhost" -E -C -b -d BienCaPhe -v TargetDatabase=BienCaPhe -i .\sqlserver\localize-schema.sql
```

Trong SSMS có thể mở [install.sql](Web/sqlserver/install.sql) và bật **Query → SQLCMD Mode** trước khi chạy. Script kiểm tra database đích còn trống trước khi tạo bảng. [generate-install.mjs](Web/sqlserver/generate-install.mjs) tạo script từ metadata và seed đã commit.

### Lược đồ tiếng Việt trong SSMS

Các bảng và cột vật lý được Việt hóa bằng [localize-schema.sql](Web/sqlserver/localize-schema.sql). Trong **Tables**, `dbo.thanhToan` chứa các cột như `idDonHang`, `phuongThuc` và `soTien`. Tại **Views**, `dbo.payments` cung cấp các tên cột theo hợp đồng truy vấn hiện có cho API. Các view đọc và ghi cùng bảng vật lý trong `BienCaPhe`.

Với máy còn dùng `HienCoffeeSqlServer`, sao lưu database và dừng ứng dụng đang kết nối trước khi nâng cấp. Chạy `install-payos.sql` vào database cũ nếu chưa có `payos_checkouts`, rồi chạy `localize-schema.sql` với `-d HienCoffeeSqlServer -v TargetDatabase=HienCoffeeSqlServer`. Đổi tên database từ phiên kết nối vào `master`, cập nhật chuỗi kết nối riêng nếu có, rồi build và khởi động lại web. Giữ bản sao lưu trước khi chuyển sang lược đồ mới.


Các script `node sqlserver/verify-lan.mjs`, `node sqlserver/verify-management.mjs` và `node sqlserver/verify-mobile.mjs` chạy trong thư mục `Web` sau khi web đã bật. Chúng tạo thêm chứng từ kiểm tra. Dùng cơ sở dữ liệu kiểm thử riêng và cấu hình HIEN_SQL_CONNECTION cho cả web lẫn script kiểm thử. Đặt `HIEN_TEST_LAN_URL` theo URL được in khi khởi động nếu máy có IP khác.

Chạy `node sqlserver/verify-accounts.mjs` trong `Web` để kiểm tra luồng quản lý tài khoản với API cục bộ. Kịch bản tạo tài khoản xác minh riêng và dọn chúng sau khi chạy.

## Khi hủy đơn và đối chiếu tồn kho

- Đơn chờ tiếp nhận chỉ giữ nguyên liệu. Hủy đơn giải phóng lượng giữ.
- Khi xác nhận thu tiền, hệ thống chuyển đơn sang Đang pha chế và xuất nguyên liệu. Hủy ở bước này được hiểu là chưa dùng nguyên liệu. Hệ thống tạo dòng Hoàn kho theo lượng và đơn giá gốc, tính lại giá bình quân và giữ dòng xuất để đối chiếu.
- Với đơn đã phục vụ hoặc ở trạng thái cũ READY, hủy sau khi pha vẫn ghi hao tổn. Hoàn tiền sau khi đơn đã hoàn thành chỉ điều chỉnh tài chính. Giao dịch payOS vẫn cần đối soát ngoài ứng dụng.
- Báo cáo Tồn kho tính xuất ròng bằng lượng xuất pha chế trừ lượng hoàn kho. Khi kiểm tra một đơn đã hủy, đối chiếu các dòng xuất và hoàn cùng mã đơn.
