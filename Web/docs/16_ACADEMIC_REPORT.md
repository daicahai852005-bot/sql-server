# 16. Báo cáo bài tập lớn

Trang 1 ghi tên đề tài, nhóm và danh sách thành viên. Trang 2 ghi phân công. Báo cáo gồm Phần 1 Đặt bài toán, Phần 2 Phân tích và thiết kế, Phần 3 Cài đặt phần mềm. Có thể đính kèm mã nguồn tiêu biểu trong phụ lục. Giảng viên yêu cầu trình bày form theo trình tự thực hiện và kết quả. [Bàn giao yêu cầu](../references/Coffee_Management_System_Handoff.md#a-bố-cục-báo-cáo-theo-ảnh-hướng-dẫn-của-giảng-viên)

## Phần 1 — Đặt bài toán

Nêu bối cảnh quán cà phê, mục tiêu tích hợp bán hàng, tồn kho và kế toán, phạm vi demo, vai trò sử dụng và giới hạn của hóa đơn nội bộ và QR trong chế độ thử.

## Phần 2 — Phân tích và thiết kế

Giữ bốn nội dung phân tích bằng văn bản trong báo cáo. Nhóm lưu hướng dẫn vẽ thủ công trong tài liệu riêng. Bổ sung ma trận quyền, quy tắc kế toán và cách xử lý các nhánh lỗi. [Yêu cầu chức năng](02_FUNCTIONAL_REQUIREMENTS.md) · [Quyền truy cập](12_SECURITY_REQUIREMENTS.md) · [Quy tắc kế toán](04_ACCOUNTING_RULES.md)

- **Use Case.** Khách quét QR, chọn tùy chỉnh, đặt món, thanh toán mô phỏng và theo dõi đơn trong phiên bàn. Nhân viên có quyền vận hành xử lý đơn. Người được phân quyền kho quản lý nguyên liệu, công thức và phiếu nhập. Người có quyền kế toán xem hóa đơn, phiếu thu chi và báo cáo theo ngày. Mô tả điều kiện trước của mỗi thao tác và kết quả mà tác nhân nhìn thấy.
- **Activity.** Phiên bàn hợp lệ và tồn khả dụng là điều kiện xác nhận giỏ. Đặt đơn chuyển sang chờ tiếp nhận và giữ tồn. Khi khoản thu đủ và đơn đã tiếp nhận, pha chế tiêu hao lượng giữ. Sau phục vụ, hoàn thành ghi hóa đơn, doanh thu và giá vốn. Trình bày riêng các nhánh hết hạn chưa thanh toán, hoàn hủy trả giữ trước pha chế và hao tổn sau pha chế. [Luồng nghiệp vụ](03_BUSINESS_WORKFLOWS.md)
- **Sequence.** Safari gửi yêu cầu đặt món đến Next.js API. PostgreSQL xác thực phiên và lưu đơn, giá lịch sử, định lượng và giữ tồn trong cùng giao dịch. Supabase Realtime báo thay đổi để bảng nhân viên và trang khách tải lại dữ liệu. Server và PostgreSQL kiểm tra quyền và trạng thái ở từng bước thanh toán, xuất kho và hoàn thành. Theo dõi mốc dữ liệu đã ghi trước khi giao diện cập nhật. [Kiến trúc](05_SYSTEM_ARCHITECTURE.md) · [API](07_API_SPECIFICATION.md)
- **ERD.** Một bàn có nhiều phiên theo thời gian. Một phiên QR có thể phát sinh nhiều đơn. Mỗi đơn có nhiều dòng món, tùy chỉnh, lượng giữ, giao dịch thanh toán và dòng xuất. Dòng món và công thức tiêu hao được lưu dạng snapshot. Mỗi đơn hoàn thành đủ điều kiện có tối đa một hóa đơn nội bộ. Khoản hoàn liên kết khoản thu gốc. Phiếu, điều chỉnh doanh thu và sự kiện kế toán liên kết về chứng từ nguồn. [Thiết kế dữ liệu](06_DATABASE_DESIGN.md)

## Phần 3 — Cài đặt phần mềm

Giới thiệu kiến trúc, môi trường chạy và cách cài đặt bằng [hướng dẫn triển khai](15_DEPLOYMENT_GUIDE.md). Với mỗi form ghi vai trò, mục đích, đầu vào, thao tác, ảnh và kết quả. Dùng ảnh cùng mã đơn cho chuỗi nghiệm thu. Nếu dùng ảnh từ fixture, ghi rõ môi trường và số liệu của fixture trong chú thích.

### Danh sách ảnh theo trình tự

| Bước | Có thể dùng lại | Ảnh còn cần cho chuỗi HTTPS |
|---|---|---|
| 1. Quét QR và mở thực đơn | [Thực đơn sau quét ở fixture](phase5/thuc-don-sau-quet.png). | Safari trên iPhone thật sau khi quét, có host HTTPS và mã bàn đúng. Chụp sau khi vào thực đơn hoặc che token trên thanh địa chỉ. Nếu chụp thẻ QR, dùng thẻ đã hết hiệu lực hoặc làm mờ mã. |
| 2. Tùy chỉnh đồ uống | [Hộp tùy chỉnh Phase 6 ở fixture](phase6/tuy-chinh-mobile.png). Ảnh có mức giá fixture riêng. | Cà phê sữa L, 1 Thạch cà phê, đường và đá mặc định, tổng 50.000 ₫ nếu giá Cloud giữ nguyên. |
| 3. Giỏ, xác nhận và mã đơn | [Giỏ hàng](phase6/gio-hang-mobile.png) và [màn xác nhận](phase6/xac-nhan-mobile.png) ở fixture. | Giỏ và màn xác nhận có cùng tổng. Trang theo dõi sau gửi có mã đơn, đúng bàn và **Chờ tiếp nhận**. |
| 4. Bảng nhân viên tiếp nhận | [Bảng đơn](phase7/orders-desktop.png) và [chi tiết đơn](phase7/order-detail-tablet.png) ở fixture. | Đơn cùng mã xuất hiện trong **Chờ tiếp nhận** qua Realtime. Chụp mốc **Đã tiếp nhận** trên laptop hoặc iPhone. |
| 5. QR | Ảnh `demo-qr-mobile.png` từ lượt Chrome Phase 11 dưới `test-results/phase11-chrome-final/`, nếu còn trên máy. | Khung ghi **QR trong chế độ thử · Không thanh toán được** và màn sau xác nhận có **Đã thanh toán**, mã phiếu và số tiền. |
| 6. Pha chế và phục vụ | [Theo dõi tiến độ ở fixture](phase7/tracking-mobile.png) dùng để minh họa bố cục. | Hộp **Xác nhận xuất kho** và trạng thái **Đã phục vụ** cùng mã đơn. |
| 7. Hoàn thành và hóa đơn | Ảnh `invoice-with-adjustment.png` ở lượt Chrome Phase 11 minh họa riêng ca có điều chỉnh trong fixture. | Chi tiết **Hoàn thành** từ bảng đơn. Trên iPhone thật, chụp dấu tích bước cuối và **Hóa đơn nội bộ** với mã và tổng tiền. |
| 8. Đối soát kho, kế toán và CSV | Ảnh `accounting-desktop.png` và `accounting-mobile.png` từ lượt Chrome Phase 11 minh họa bố cục báo cáo. | Sổ xuất theo mã đơn và giá đã chốt, báo cáo **Mô phỏng** theo ngày Việt Nam, bộ lọc **Thực tế**, dòng chứng từ nguồn và các dòng CSV tương ứng. |

Ảnh trong `test-results/` là đầu ra cục bộ của Playwright. Các ảnh fixture thuộc những lần chạy và dữ liệu khác nhau. Dùng chúng làm ảnh minh họa từng form, kèm nhãn môi trường. Che thông tin tài khoản, cookie, khóa và mã của phiên QR đang hoạt động trước khi đưa ảnh vào báo cáo. Có thể đặt quản lý nguyên liệu, phiếu nhập, thu chi và nhân viên sau chuỗi bán hàng nếu báo cáo cần minh họa các phân hệ đó. [Ảnh giao diện đã lưu](08_UI_UX_DESIGN.md)

### Kịch bản bảo vệ

Chuẩn bị một QR HTTPS cho bàn demo được duyệt, Safari trên iPhone chưa đăng nhập nhân viên và laptop đã đăng nhập ADMIN. Mở sẵn bảng đơn `/admin/orders`, lịch sử xuất kho `/admin/stock-movements` và báo cáo. Nếu buổi bảo vệ chỉ được phép đọc Cloud, trình chiếu chứng từ đơn A và ảnh fixture theo nhãn môi trường. [Điều kiện chạy trên Vercel](15_DEPLOYMENT_GUIDE.md#phase-12--kiểm-tra-trước-khi-phát-hành)

1. **iPhone Safari — khách.** Quét QR, mở thực đơn và đọc đúng mã bàn. Xác nhận Safari hiển thị tên miền HTTPS, mở được thực đơn khi chưa đăng nhập nhân viên và sau quét hiển thị phiên bàn hợp lệ.
2. **iPhone Safari — khách.** Chọn một Cà phê sữa L và một Thạch cà phê, giữ đường và đá mặc định. Kiểm tra tổng 50.000 ₫ nếu giá hiện hành khớp ca A. Vào giỏ rồi bấm **Xác nhận đặt món** một lần. Ghi mã đơn để dùng xuyên suốt.
3. **Laptop — ADMIN.** Chờ thẻ đúng mã xuất hiện trong **Chờ tiếp nhận**. Bấm **Xem để tiếp nhận** rồi **Tiếp nhận đơn**. Trên iPhone kiểm tra trạng thái tự chuyển sang **Đã tiếp nhận**.
4. **iPhone Safari — khách.** Trong **Trạng thái thanh toán**, chọn **QR** rồi **Mô phỏng thành công**. Kiểm tra **Đã thanh toán** và đúng một **Xác nhận thanh toán**. Trên laptop đối chiếu khoản thu là mô phỏng.
5. **Laptop — ADMIN.** Chọn **Bắt đầu pha chế** → **Xác nhận xuất kho**, sau đó **Đã pha chế xong** → **Xác nhận đã phục vụ**. Ghi số dòng xuất theo mã đơn và tổng giá trị đã chốt. Khi đơn ở **Đã phục vụ**, đối chiếu chưa có hóa đơn, doanh thu hay giá vốn bán hàng.
6. **Laptop — ADMIN.** Bấm **Hoàn thành đơn** → **Xác nhận hoàn thành**. Trên iPhone chờ **Hóa đơn nội bộ** và kiểm tra dấu tích bước cuối. Hóa đơn giữ nguyên số lượng, tùy chỉnh và giá tại lúc đặt. Đối chiếu chỉ có một hóa đơn.
7. **Laptop — ADMIN.** Trong sổ xuất kho, cộng các dòng xuất của đúng mã đơn theo giá ở thời điểm pha chế. Mở báo cáo **Doanh thu**, **Giá vốn**, **Lợi nhuận** và phạm vi **Mô phỏng**, đặt ngày Việt Nam của đơn, xuất CSV và lọc dòng theo mã. So doanh thu với hóa đơn, COGS với sổ xuất, lãi gộp với doanh thu thuần trừ COGS. Khoản thu QR trong chế độ thử phải có nguồn phiếu riêng và đóng góp 0 ₫ vào tiền thực tế.

Ca A đã nghiệm thu qua LAN dùng Supabase Cloud, với iPhone Safari thật. Đơn `H-38ACD82E76` có hóa đơn `HD-H-38ACD82E76`, doanh thu 50.000 ₫, 8 dòng xuất và COGS 19.883 ₫, lãi gộp 30.117 ₫. CSV theo ngày Việt Nam 02/12/2026 xác nhận các dòng nguồn của đơn A. Khi diễn tập đơn khác, dùng chi phí xuất đã chốt của chính đơn đó. [Bằng chứng nghiệm thu](../PROGRESS.md)
