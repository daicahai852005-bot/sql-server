# 08. UI/UX
Khách mobile-first, cao cấp tối giản: Cream #F5F0E8, Beige #D8C3A5, Coffee #795548, Espresso #3E2723, Charcoal #222222. Chữ dễ đọc, nút tối thiểu 44px, giá VND rõ, bàn luôn hiển thị. Dùng ảnh có quyền hoặc placeholder trung tính; không sao chép thương hiệu.
| Màn hình | Thành phần |
|---|---|
| /menu | số bàn, search, danh mục, card ảnh/giá/hết hàng, giỏ sticky |
| /menu/[id] | size/topping/đường/đá, ghi chú, qty, tổng, thêm giỏ |
| /cart | sửa/xóa món, tổng, xác nhận |
| /checkout | lựa chọn mô phỏng, nhãn không thu tiền thật, lỗi/thử lại |
| /order/[id] | timeline đơn, thanh toán riêng, xem hóa đơn |
| /admin/dashboard | KPI thu tiền, doanh thu, số đơn, tồn thấp riêng |
| /admin/orders | Kanban trạng thái, filter bàn, chi tiết, realtime + reconnect |
| /admin/pos | chọn bàn, món, giỏ, thanh toán nội bộ |
| /admin/tables, menu, recipes | bảng CRUD, QR, định lượng |
| /admin/inventory, suppliers, purchases | tồn, phiếu nhập/xuất, cảnh báo |
| /admin/invoices, finance, reports | chứng từ, đối soát, bộ lọc, CSV |
| /admin/employees, settings | quyền, trạng thái, cấu hình |
Quản lý desktop sidebar, bảng compact, trạng thái có chữ và màu; dialog xác nhận thao tác hậu quả; empty/loading/error, focus keyboard, aria-label, contrast, responsive.

## Nền tảng Phase 4

Hiên Cà Phê là tên hiển thị của bộ giao diện. Trang khách dùng ảnh đồ uống và tiêu đề serif. Cổng nhân viên dùng điều hướng cố định và bố cục bảng gọn. Be Vietnam Pro và Playfair Display được lưu cục bộ với ký tự tiếng Việt. Ảnh WebP được phục vụ qua Next.js Image.

| Token | Sử dụng |
|---|---|
| Cream `#F5F0E8`, Beige `#D8C3A5`, Coffee `#795548`, Espresso `#3E2723`, Charcoal `#222222`, White `#FFFFFF` | Màu thương hiệu, nền ấm, nội dung và bề mặt |
| `--background`, `--foreground`, `--primary`, `--secondary`, `--muted-foreground`, `--border`, `--input` | Màu theo vai trò giao diện, ánh xạ vào Tailwind v4 |
| `--success`, `--warning`, `--destructive`, `--info` và các token `*-surface` | Chữ và nền cho trạng thái có nhãn |
| `--font-sans`, `--font-display` | Be Vietnam Pro cho nội dung và Playfair Display cho nhận diện |
| `--radius`, `--panel-shadow`, `--ring` | Bo góc nền 10 px, đổ bóng bảng nhẹ và viền focus |
| Thang Tailwind và `content-width` | Khoảng cách theo đơn vị 4 px, lề nội dung 20/32/48 px |

Các token nằm trong `src/app/globals.css`. Component dùng chung trong `src/components/ui` gồm button, input, select, tìm kiếm, badge, card, table, dialog, dropdown, sheet, pagination, tabs, tooltip, toast, skeleton, empty/error state, confirmation dialog và page header. Các primitive có tương tác dùng Radix và các icon dùng Lucide. [Registry shadcn/ui](https://ui.shadcn.com/docs/installation/manual)

| Khu vực | Phạm vi triển khai |
|---|---|
| `/admin` và alias `/admin/dashboard` | Layout bảo vệ, sidebar thu gọn trên desktop, drawer trên màn hình nhỏ, đường dẫn, thông tin vai trò và menu tài khoản. Dashboard tách doanh thu ghi nhận và tiền thực thu, hiển thị gạch ngang khi thiếu dữ liệu. Component Recharts nhận chuỗi doanh thu đã ghi nhận khi có nguồn dữ liệu. |
| `/admin/employees` | Bảng danh sách thực theo quyền ADMIN. Component dự phòng xử lý truy vấn đang tải, lỗi và thiếu quyền. |
| Các lối vào quản trị khác | Điều hướng theo vai trò và trang thông báo phân hệ chưa mở. Mỗi trang kiểm tra vai trò trước khi hiển thị. |
| `/login` | Giao diện mới dùng button, input và thông báo lỗi chung. Form gọi Server Action Phase 3. |
| `/`, `/menu`, `/cart`, `/checkout`, `/order` | Layout công khai. Thực đơn có tìm kiếm bỏ dấu, lọc danh mục, tùy chỉnh xem trước và thanh giỏ hàng. Bàn hiển thị chưa xác định. Thanh toán và tiến độ đơn có bố cục riêng. |

Các layout nằm trong `src/app/(customer)` và `src/app/admin`. `src/components/admin` chứa điều hướng, dashboard và component biểu đồ. `src/components/customer` chứa các phần hiển thị và dữ liệu minh họa. App Router render trang và layout ở server. Drawer, menu tài khoản, tìm kiếm và tùy chỉnh món chạy ở client. Quyền thực tế được kiểm tra ở server và PostgreSQL RLS.

Điều hướng hỗ trợ bàn phím và có viền focus. Dialog hỗ trợ Escape, giữ focus khi mở và trả focus sau khi đóng. CSS tôn trọng `prefers-reduced-motion`. Bố cục hướng tới 375, 768 và 1280 px trở lên. Trạng thái tiến độ đơn và trạng thái thanh toán hiển thị riêng.

### Ảnh chụp kiểm thử

Ảnh chụp bằng Playwright trên bản production cục bộ. Desktop dùng viewport 1440 × 1000 px và mobile dùng 375 × 812 px. Tên trên màn hình quản trị là hồ sơ kiểm thử.

| Màn hình | Desktop | Mobile |
|---|---|---|
| Trang chủ khách | [Trang chủ](phase4/customer-desktop.jpg) | [Trang chủ](phase4/customer-mobile.jpg) |
| Thực đơn và tùy chỉnh | | [Thực đơn](phase4/menu-mobile.jpg) · [Tùy chỉnh](phase4/customization-mobile.jpg) |
| Tổng quan quản trị | [Bảng điều khiển](phase4/dashboard-desktop.jpg) | [Bảng điều khiển](phase4/dashboard-mobile.jpg) · [Drawer](phase4/drawer-mobile.jpg) |
| Nhân viên | [Danh sách](phase4/employees-desktop.jpg) | [Danh sách](phase4/employees-mobile.jpg) |
| Đăng nhập | [Đăng nhập](phase4/login-desktop.jpg) | [Đăng nhập](phase4/login-mobile.jpg) |

### Nguồn ảnh minh họa

Dùng ImageGen tích hợp để tạo ảnh. Ảnh hero lưu tại `public/images/hien/coffee-hero.webp`. Bốn ảnh món cắt từ bộ ảnh 2 × 2 và lưu cùng thư mục dưới tên `ca-phe-sua.webp`, `bac-xiu.webp`, `matcha-latte.webp` và `tra-dao.webp`.

<details>
<summary>Hai prompt tạo ảnh</summary>

~~~text
Use case: photorealistic-natural. Asset type: landscape hero photograph for a refined Vietnamese cafe website named Hiên, with no text in the image. Editorial still life of a freshly poured Vietnamese iced milk coffee in a clear ribbed glass on a warm walnut table, a small traditional stainless steel phin and scattered roasted coffee beans nearby. Soft oblique morning sunlight, muted tan plaster behind, directional shadows, warm espresso and cream palette, soft natural film grain, realistic ice and condensed milk layers. Camera near table height, coffee large and centered slightly right, usable throughout wide and portrait crops. Upscale tactile magazine photography. No hand, no text, no watermark, no branding.

Use case: product-mockup. One photographic contact sheet asset for a Vietnamese cafe menu, in a perfectly aligned 2x2 grid with NO border, no gutter, no text. Each quadrant is an independent square shot with the glass alone centered well within its quadrant and margins on every side. Top left Vietnamese iced coffee with milk in a short clear ribbed glass on dark tan. Top right bạc xỉu white condensed milk with a thin layer of coffee in a tall clear glass on cream. Bottom left iced matcha latte with distinctive moss green layer on a sage taupe surface. Bottom right iced peach-orange tea with a slice of orange on warm pale peach. All drinks photographed at a natural table angle, soft natural side lighting, tactile solid backdrops, warm editorial hospitality look. Exact quadrants equally spaced, no subject crosses quadrants, no marks or text.
~~~

</details>

## Phase 4.1 — Cà phê sữa đá qua năm khung hình

Trang chủ dùng nền Espresso, ánh sáng hổ phách và chữ màu Cream để kể quá trình pha một ly cà phê sữa đá. Hero phủ chiều rộng màn hình, cao tối thiểu `100svh`, với lối vào thực đơn và liên kết bỏ qua ở ngay khung đầu. Phần tiếp theo gồm giới thiệu Hiên, món nổi bật, câu chuyện chiếc phin, lối vào thực đơn và footer. Trang `/menu?table=<table-token>` truy cập thẳng thực đơn xem trước. Xác thực phiên bàn thuộc giai đoạn sau.

### Storyboard

| Cảnh | Thời gian dự kiến nếu dựng video | Khung hình và chữ |
|---|---|---|
| 01 | 00:00–00:03 | Cận hạt cà phê rang trên bàn gỗ óc chó sẫm. Ánh sáng ngang bắt vân hạt. Chữ “Hạt cà phê rang”. |
| 02 | 00:03–00:06 | Muỗng nghiêng, bột rơi vào phin inox trên đĩa. Chữ “Cà phê vào phin”. |
| 03 | 00:06–00:09 | Phin tựa trên miệng ly có rãnh. Một giọt cà phê rơi bên trong ly, trên lớp sữa đặc. Chữ “Từng giọt cà phê”. |
| 04 | 00:09–00:12 | Dòng cà phê đi qua đá và tạo vân trong sữa đặc. Chữ “Cà phê quyện sữa”. |
| 05 | 00:12–00:15 | Ly thành phẩm với đá và hơi nước ngưng, phin phía sau. Chữ “Ly cà phê sữa đá”. |

### Tích hợp và tải media

`src/components/customer/cinematic-scenes.ts` tập trung URL và lời dẫn. Thay ảnh theo tên trong `public/media/cinematic/` hoặc cập nhật cấu hình này để đổi bộ ảnh. Mỗi cảnh có bản ngang 1440 × 810 và bản dọc 504 × 896. Năm tệp WebP ngang có tổng 339.186 byte. Năm tệp dọc có tổng 227.548 byte. Ảnh đầu hiển thị từ HTML ban đầu, có ưu tiên tải cao. Trình duyệt chọn bản ngang hoặc dọc qua `picture`.

Hero tải GSAP và ScrollTrigger sau khi ảnh đầu giải mã và điều kiện thiết bị cho phép. Bốn ảnh còn lại được tải ưu tiên thấp và giải mã trước khi bật chuỗi ảnh. CSS sticky giữ khung ảnh trong phần giới thiệu. Timeline dùng `scrub: true` để cập nhật lớp ảnh, chữ cảnh và thanh tiến độ theo vị trí cuộn ở cả hai chiều. GSAP context thu hồi timeline và trigger khi rời trang hoặc khi điều kiện hiển thị thay đổi. Phần nội dung bên dưới render ở server và tải ảnh lười. [ScrollTrigger](https://gsap.com/docs/v3/Plugins/ScrollTrigger/) · [GSAP context](https://gsap.com/docs/v3/GSAP/gsap.context%28%29/)

Chế độ giảm chuyển động, tiết kiệm dữ liệu, mạng 2G, bộ nhớ hoặc lõi xử lý do trình duyệt báo ở mức thấp, và viewport thấp hơn 600 px dùng ảnh tĩnh. Lỗi tải cảnh tiếp theo giữ ảnh đầu và cuộn thường. Khi ảnh đầu lỗi, hero dùng `public/images/hien/coffee-hero.webp` thay thế. Nếu khách đã cuộn qua đầu trang hoặc mở liên kết neo, hero giữ bố cục tĩnh để tránh dịch vị trí đọc.

Chuỗi WebP hiện có cho phép đổi chiều cuộn với dung lượng nhỏ và ảnh chuyển liền mạch tại các mốc. Chuyển động trong từng cảnh ở mức ảnh tĩnh. Nếu dựng video sau, xuất bản ngang 1280 × 720 và dọc 540 × 960, H.264 MP4 với `faststart`, không âm thanh, 15 giây ở 24 fps. Đặt keyframe cách 0,25–0,5 giây để thử seek ngược. Ngân sách nén dự kiến 2 MB bản ngang và 1 MB bản dọc. Kiểm tra độ trễ khi tua trên điện thoại trước khi thay cơ chế hiển thị.

### Ảnh chụp Phase 4.1

| Kích thước | Ảnh chụp trên bản production cục bộ |
|---|---|
| Desktop 1440 × 900 | [Cảnh hạt rang](phase41/cinematic-desktop.jpg) · [Cảnh ly thành phẩm](phase41/cinematic-desktop-finished.jpg) |
| Mobile 375 × 812 | [Cảnh hạt rang](phase41/cinematic-mobile.jpg) · [Cảnh nhỏ phin](phase41/cinematic-mobile-phin.jpg) |
| Tablet 768 × 1024 | [Ảnh tĩnh khi giảm chuyển động](phase41/cinematic-tablet-reduced-motion.jpg) |

<details>
<summary>Prompt tiếng Anh để dựng video</summary>

~~~text
Create a 15-second cinematic coffee film for Hiên, a Vietnamese coffee shop, in five continuous three-second shots. Shot 1: macro roasted robusta beans spill from a dark dosing cup onto blackened walnut. Shot 2: roasted grounds fall from a small scoop into an open traditional stainless steel Vietnamese phin. Shot 3: the phin rests on the rim of a clear ribbed glass and a drop falls below the filter into coffee above condensed milk. Shot 4: coffee pours over clear ice and swirls into the milk. Shot 5: the finished Vietnamese iced milk coffee sits still, with condensation and the phin softly visible behind it. Maintain the same ribbed glass, phin, walnut counter and amber side light. Use stable three-quarter framing, a soft dark left area for web text, and keep the main action in a portrait-safe crop on the right. Compose clean frames for forward and reverse scroll seeking. No text, logos, audio, hands, flicker or abrupt reframing. Deliver 16:9 and 9:16 masters at 24 fps.
~~~

</details>

<details>
<summary>Prompt ImageGen tích hợp cho bộ ảnh đã dùng</summary>

~~~text
Use case: photorealistic-natural. Landscape cinematic frame for Hiên, a Vietnamese specialty coffee shop. A tactile near-black espresso-brown studio with a blackened walnut work surface, muted umber wall, rich warm amber raking light from the upper right, deep detailed shadows, real stainless steel and real liquid. Widescreen crop friendly, low three-quarter lens angle, one dominant subject centered at x=68% and vertically around the middle. The entire left third is dark softly textured negative space intended for text. Preserve enough room around the subject for a tight portrait crop centered on the right of frame. Film-grain subtle enough for a premium editorial photograph. Zero text, no logos, no overlays, no frames, no watermark.

Frame 1. An extreme close-up of freshly roasted Vietnamese robusta coffee beans spilled out of a small dark metal dosing cup, with very large roasted beans and their realistic split creases dominating the right half. The beans spill diagonally toward the lower center. A warm reflected amber streak traces curved edges. A few loose beans near the dark left area softly out of focus. Tactile, air still, confident high contrast, beautiful coffee advertising still.
Frame 2. A traditional small stainless steel Vietnamese phin filter with its lid removed sits on a charcoal ceramic saucer. A metal scoop entering from the right tips freshly ground coffee into the visible open cylinder. Distinct dry grains mid-air in a small soft stream. Show the recognizable flange and circular rim clearly, focus on the coffee inside the phin.
Frame 3. A traditional stainless steel Vietnamese phin on a blackened walnut table, suspended just above a short ribbed clear glass by its saucer rim. Frame the gap between the bottom of the phin and the cup lip with one glistening dark amber droplet falling beneath the dripper toward a visible bed of thick condensed milk in the glass. Make it physically coherent with gravity, minimal composition, sharply resolved coffee drop and phin texture.
Frame 4. A short heavy, clear, vertically ribbed Vietnamese coffee tumbler on the blackened walnut table. Large clear ice cubes and distinct ivory condensed milk at the bottom. A thin coffee stream entering from just above at the right creates honey-brown swirls around the ice, glowing from the amber light. Show the glass rim and condensation. Make the milk swirl natural, beautiful macro liquid photography.
Frame 5. A finished Vietnamese iced milk coffee in the same short vertically ribbed glass, with clear square ice, subtle swirls of brown coffee and cream, condensation, standing naturally on the blackened walnut table. A traditional small brushed stainless steel Vietnamese phin and a few beans softly out of focus behind it. Shaped directional light traces the tumbler rim and highlights the milk coffee. A timeless confident editorial frame.

Use case: precise-object-edit. Correct exactly one physical flaw in this supplied cinematic Vietnamese phin coffee frame. Keep the dark negative space on the left, right-side composition, camera angle, hammered steel, ribbed glass, light, table and color grade. The phin must no longer float. Put its flat circular flange in direct visible contact with the entire rim of the glass, like a genuine Vietnamese phin sitting on the top of a cup. Raise the clear glass so the rim touches the bottom of the flange without any gap, then adjust the milk and coffee fill slightly lower to create visible empty space INSIDE the top of the glass. Depict one tiny coffee droplet in that empty air space INSIDE the transparent glass, below its rim, falling from the bottom of the perforated filter into the dark coffee standing above the condensed milk. Maintain a beautifully realistic glass silhouette and finished cinematic photograph. No hands, marks, text or added objects.
~~~

</details>

## Phase 5 — Thực đơn và phiên bàn

Các mục **Danh mục**, **Đồ uống**, **Topping**, **Quản lý bàn** và **Mã QR** xuất hiện với ADMIN và MANAGER hoạt động. Danh sách dùng bộ lọc, huy hiệu và phân trang theo design system hiện có. Hộp thoại chỉnh sửa có nhãn biểu mẫu, lỗi tại chỗ và xác nhận khi ngừng hoạt động. Trong **Đồ uống**, nút **Kích cỡ** mở danh sách giá phụ thu. Ảnh có thể chọn từ thư viện hoặc tải lên. Phần QR dùng thẻ trắng tương phản cao, nhận diện Hiên, mã bàn, hạn và nút tải PNG, sao chép, in. Chế độ in chỉ hiện nội dung thẻ.

`/menu` giữ nền Cream, chữ Espresso và ảnh món. Máy chủ kiểm tra phiên bàn trước khi hiển thị mã bàn. Khách dùng tab danh mục và tìm kiếm không dấu trên các món đã công bố. Chạm thẻ món hoặc dùng phím Enter trên nút của thẻ để xem ảnh, giá và mô tả đã nhập, kể cả khi món chưa có kích cỡ hay topping. Nếu đã cấu hình tùy chọn, hộp thoại cho xem trước lựa chọn và phụ thu. Món và tùy chọn chưa sẵn sàng có nhãn **Tạm hết**. Trạng thái tải, trống và lỗi bản ghi dùng ngôn ngữ tiếng Việt. Trang chủ giữ ảnh và bố cục giới thiệu từ Phase 4.1.

### Ảnh chụp Phase 5

Playwright chụp từ bản production cục bộ với dữ liệu kiểm thử. Ảnh desktop ở 1440 × 900 px, ảnh thực đơn ở chiều rộng 375 px.

- [Danh sách đồ uống](phase5/do-uong.png)
- [Quản lý bàn](phase5/quan-ly-ban.png)
- [Thẻ QR Hiên Cà Phê](phase5/the-qr.png)
- [Thực đơn trên màn hình điện thoại](phase5/thuc-don-di-dong.png)
- [Thực đơn đã nhận diện đúng bàn qua QR](phase5/thuc-don-sau-quet.png)
## Phase 6.1 — Tùy chỉnh món

Hộp thoại giữ ảnh, mô tả và giá gốc ở đầu. Thẻ kích cỡ, các mức đường thêm và đá dùng nhóm radio. Topping dùng checkbox với phụ thu từng phần và bộ đếm phần khi được chọn. Phần tùy chọn và ghi chú cuộn riêng trên màn hình thấp. Số ly, tổng tiền theo lựa chọn và nút thêm giỏ nằm ở chân hộp thoại. Khi xem menu chưa quét QR, khách có thể thử lựa chọn và xem tổng tạm tính.
## Phase 7 — Bảng đơn và theo dõi

Bảng đơn nhóm theo năm trạng thái vận hành. Nút **Lịch sử** mở hai nhóm hoàn thành và hủy. Thẻ hiển thị mã, bàn, giờ đặt, thời gian chờ, số ly, nguồn, tổng tiền và hai trạng thái riêng. Đơn mới có viền nổi và thông báo. Âm báo chỉ bật qua thao tác của người dùng. Thanh trên hiển thị kết nối cùng nút làm mới. Hộp thoại chi tiết dùng giá và tùy chọn đã lưu, có lịch sử và xác nhận hủy với lý do. Khách sử dụng trang theo dõi phù hợp màn hình hẹp.

Ảnh từ Chrome với dữ liệu kiểm thử cục bộ.

- Viewport 1440 × 1000. [Bảng đơn desktop](phase7/orders-desktop.png)
- Viewport 960 × 1024. [Chi tiết đơn trên tablet](phase7/order-detail-tablet.png)
- Viewport 375 × 812. [Theo dõi đơn trên mobile](phase7/tracking-mobile.png)
