# 14. Lộ trình phát triển
| Phase | Đầu ra | Cổng nghiệm thu |
|---|---|---|
| 1 | Next.js, TS, Tailwind, Git, thư mục docs | lint/type/build, trang scaffold |
| 2 | PostgreSQL migrations, seed, constraints | reset test DB thành công, quan hệ và invariant pass |
| 3 | Supabase Auth/RBAC/RLS | role allow/deny, session |
| 4 | Layout, sidebar, design system shadcn/ui | mobile/desktop, trạng thái |
| 5 | Quản lý thực đơn, bàn, phiên QR và thực đơn khách | Sửa dữ liệu và đổi trạng thái, mã đúng bàn, hết hạn và thu hồi, phân quyền |
| 6 | Website gọi món | giỏ, customize, đặt đơn/giữ tồn |
| 7 | Đơn Realtime | hai thiết bị, reconnect, trạng thái |
| 8 | Thanh toán mô phỏng, thanh toán tiền mặt và hóa đơn nội bộ | Thất bại, thử lại, hoàn tiền, snapshot hóa đơn |
| 9 | Kho/NCC/recipe | nhập xuất tồn, cạnh tranh, hao tổn |
| 10 | Kế toán | đối soát thu chi, doanh thu, COGS, lợi nhuận |
| 10.1 | Tích hợp thanh toán QR thật qua payOS, theo đặc tả bổ sung | Xác minh webhook, đối soát và xử lý lặp an toàn |
| 11 | Kiểm thử/bảo mật | toàn bộ T01–T17, khắc phục lỗi |
| 12 | Deploy/báo cáo | demo điện thoại/laptop, tài liệu và ảnh |
## Tích hợp theo phụ thuộc
Phase 2 xây cấu trúc kho và transaction invariant trước; phase 6–8 cần dùng DB routines thật hoặc giới hạn demo rõ ràng, không mock sai nghiệp vụ; phase 9 hoàn thiện giao diện và báo cáo kho. Phase 10 hoàn thiện báo cáo và đối soát trên chứng từ đã phát sinh, không ghi trùng.
Đặc tả Phase 5 bổ sung mốc 10.1 so với handoff. Giao diện và giao dịch Phase 8 giữ khả năng tách nhà cung cấp thanh toán. payOS chỉ thuộc Phase 10.1.
Mỗi phase cập nhật PROGRESS, kết quả lệnh, commit. Không nhảy phase.
