import { Suspense, type ReactNode } from "react";
import { AdminShell } from "@/components/admin/admin-shell";
import { getAdminAccess } from "@/components/admin/access";
import { roleLabels } from "@/lib/auth/employee";
import { AccessMessage, AdminLoading } from "./access-message";

async function ProtectedAdminLayout({ children }: { children: ReactNode }) {
  const access = await getAdminAccess();
  if (access.status !== "allowed") {
    return <main className="content-width py-10"><AccessMessage status={access.status} /></main>;
  }

  const { fullName, role } = access.employee;
  return <AdminShell employee={{ fullName, role, roleLabel: roleLabels[role] }}>{children}</AdminShell>;
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<main className="content-width py-10"><AdminLoading /></main>}>
      <ProtectedAdminLayout>{children}</ProtectedAdminLayout>
    </Suspense>
  );
}
