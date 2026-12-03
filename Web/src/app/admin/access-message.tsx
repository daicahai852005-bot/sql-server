import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { logout } from "@/app/login/actions";
export function AdminLoading() {
  return (
    <div role="status" aria-label="Đang tải cổng nhân viên" className="space-y-5">
      <span className="sr-only">Đang tải cổng nhân viên…</span>
      <Skeleton className="h-9 w-40" />
      <div aria-hidden="true" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((item) => <Skeleton key={item} className="h-28 rounded-xl" />)}
      </div>
    </div>
  );
}

export function AccessMessage({ status }: { status: "forbidden" | "unavailable" }) {
  const forbidden = status === "forbidden";
  return (
    <Card className="mx-auto max-w-xl gap-5 p-6 shadow-panel sm:p-8">
      <PageHeader
        title={forbidden ? "Không có quyền truy cập" : "Dịch vụ tạm thời gián đoạn"}
        description={forbidden ? "Tài khoản hiện tại không được phép mở trang này." : "Vui lòng thử lại sau."}
      />
      <div className="flex flex-wrap gap-3">
        <Button asChild variant="outline" className="h-11"><Link href="/admin">Tổng quan</Link></Button>
        <form action={logout}><Button type="submit" variant="secondary" className="h-11">Đăng xuất</Button></form>
      </div>
    </Card>
  );
}
