# 05. Kiến trúc
```mermaid
flowchart TD
 K[Mobile khách] --> A[Next.js App Router / API]
 M[Desktop quản lý] --> A
 A --> D[(Supabase PostgreSQL)]
 A --> U[Supabase Auth]
 D --> R[Supabase Realtime]
 R --> M
```
Next.js 16 TypeScript strict, Tailwind + shadcn/ui; API Route Handlers, Supabase PostgreSQL/Auth/Realtime/Storage, QRCode, Recharts; Playwright; GitHub, Vercel. Không thay công nghệ hoặc chia DB.
## Thư mục mục tiêu theo phase
src/app/(customer), src/app/(admin), src/app/api; src/components/ui, src/features/{orders,inventory,accounting}; src/lib/{supabase,validation,auth}; src/types; supabase/migrations, supabase/seed.sql; tests/e2e. Thư mục có thể được tạo khi cần, phase 1 chỉ scaffold.
## Ranh giới
UI gọi API; server kiểm validate, RBAC, session, tính tiền; nghiệp vụ đa bảng dùng PostgreSQL transaction/RPC có quyền tối thiểu; RLS bảo vệ truy cập. Realtime chỉ thông báo thay đổi cho nhân viên được phép, sau nhận event refetch; không dùng event làm nguồn ghi sổ.
Supabase URL và publishable key có thể public; secret chỉ server; không cần credentials để build scaffold. Không lưu bí mật vào Git.
