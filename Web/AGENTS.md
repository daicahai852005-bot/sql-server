# Bản sao SQL Server

Trong thư mục này, phạm vi bản sao được xác định tại `../AGENTS.md`. Các yêu cầu giữ PostgreSQL và dịch vụ Supabase bên dưới mô tả dự án nguồn. Các quy tắc nghiệp vụ và kiểm thử vẫn dùng để đối chiếu bản sao.

## Chỉ dẫn của dự án nguồn
- Đọc README, MASTER_PROMPT, PROGRESS và 16 tài liệu docs trước khi sửa code. Handoff gốc là nguồn bối cảnh; nếu mâu thuẫn với đặc tả bổ sung thì nêu rõ, không tự ý đổi phạm vi.
- Giữ Next.js 16 App Router, TypeScript strict, Tailwind, shadcn/ui, Next.js API, PostgreSQL/Supabase Auth/Realtime/Storage, QRCode, Recharts, Playwright; GitHub/Vercel. Không thay bằng LocalStorage hoặc hai database riêng.
- Hai giao diện khách/nhân viên cùng backend. Khách không bắt buộc đăng ký. Không triển khai thanh toán thật mặc định.
- Tách trạng thái đơn, thanh toán, kho và bút toán; không lấy tiền thu làm doanh thu hoàn thành. Giá, công thức, giá vốn lịch sử bất biến; không xóa chứng từ đã ghi sổ.
- Mọi xác thực nghiệp vụ ở server; tiền VND số nguyên, lượng đo decimal; giao dịch DB nguyên tử, khóa cạnh tranh, idempotency. Không ghi secret; kiểm tra quyền từng API.
- Không chuyển giai đoạn khi chưa đạt tiêu chí. Mỗi giai đoạn: đọc docs, nêu phạm vi, triển khai, chạy lint/typecheck/build/test thích hợp, ghi kết quả thật vào PROGRESS, commit Git. Không báo pass nếu chưa chạy.
- Dùng tiếng Việt giải thích, code/tên bảng/API tiếng Anh nhất quán. Không tự ý triển khai phase kế tiếp. Khi cần quyết định nghiệp vụ chưa có, ghi giả định hoặc hỏi nếu ảnh hưởng dữ liệu/chứng từ.
