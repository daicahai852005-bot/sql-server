import { Suspense } from "react";
import { getAdminAccess } from "@/components/admin/access";
import { Dashboard } from "@/components/admin/dashboard";
import { AccessMessage, AdminLoading } from "./access-message";
import { firstOrderPage, orderReaders } from "@/lib/ordering/employee-model";
import { catalogManagementRoles } from "@/lib/catalog/roles";

async function DashboardPageContent() {
  const access = await getAdminAccess();
  if (access.status !== "allowed") return <AccessMessage status={access.status} />;
  const [orders, tables] = await Promise.all([
    orderReaders.includes(access.employee.role)
      ? access.supabase.rpc("phase7_orders", { ...firstOrderPage, p_history: null }) : null,
    catalogManagementRoles.some((role) => role === access.employee.role) ? access.supabase.rpc("phase5_admin_tables") : null,
  ]);
  return <Dashboard orders={orders?.data ?? undefined} tables={tables?.data ?? undefined} />;
}

export default function AdminPage() {
  return <Suspense fallback={<AdminLoading />}><DashboardPageContent /></Suspense>;
}
