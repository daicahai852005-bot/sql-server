import { Users } from "lucide-react";
import { Suspense } from "react";
import { getAdminAccess } from "@/components/admin/access";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { employeeAdministrationRoles, employeeDirectoryLimit, readEmployeeDirectory, roleLabels } from "@/lib/auth/employee";
import { AccessMessage, AdminLoading } from "../access-message";

async function EmployeeDirectory() {
  const access = await getAdminAccess();
  if (access.status !== "allowed") return <AccessMessage status={access.status} />;
  if (!employeeAdministrationRoles.includes(access.employee.role)) return <AccessMessage status="forbidden" />;

  const { data, error } = await readEmployeeDirectory(access.supabase);
  if (error) return <AccessMessage status="unavailable" />;

  return (
    <section className="min-w-0 space-y-6">
      <PageHeader title="Danh sách nhân viên" description="Xem vai trò và trạng thái truy cập của từng tài khoản." />
      <Card className="gap-0 overflow-hidden py-0 shadow-panel">
        {data.length > 0 ? (
          <Table aria-label="Hồ sơ nhân viên" className="table-fixed">
            <TableHeader className="bg-muted/75">
              <TableRow>
                <TableHead scope="col" className="w-[37%] px-3 py-3 text-xs text-espresso sm:px-5">Họ và tên</TableHead>
                <TableHead scope="col" className="w-[37%] px-1 py-3 text-xs text-espresso sm:w-[38%] sm:px-5">Vai trò</TableHead>
                <TableHead scope="col" className="px-1 py-3 text-xs text-espresso sm:px-5">Trạng thái</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((employee) => (
                <TableRow key={employee.id}>
                  <th scope="row" className="px-3 py-4 text-left text-xs font-semibold wrap-break-word sm:px-5 sm:text-sm">{employee.full_name}</th>
                  <TableCell className="px-1 py-3 pr-2 text-xs leading-relaxed whitespace-normal text-muted-foreground sm:px-5 sm:text-sm">{roleLabels[employee.role]}</TableCell>
                  <TableCell className="px-1 py-3 sm:px-5">
                    <Badge variant="outline" className={employee.active
                      ? "border-transparent bg-success-surface px-1.5 text-[0.65rem] font-semibold text-success sm:px-2 sm:text-xs"
                      : "border-transparent bg-muted px-1.5 text-[0.65rem] font-semibold text-muted-foreground sm:px-2 sm:text-xs"
                    }>{employee.active ? "Hoạt động" : "Đã khóa"}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : <EmptyState title="Chưa có hồ sơ nhân viên để hiển thị" icon={Users} />}
        {data.length === employeeDirectoryLimit && <p className="border-t border-border px-4 py-3 text-sm text-muted-foreground">Hiển thị tối đa {employeeDirectoryLimit} hồ sơ.</p>}
      </Card>
    </section>
  );
}

export default function EmployeesPage() {
  return <Suspense fallback={<AdminLoading />}><EmployeeDirectory /></Suspense>;
}
