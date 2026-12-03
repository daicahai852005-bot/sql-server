import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getAdminAccess } from "@/components/admin/access";
import { reservedSections } from "@/components/admin/navigation";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { AccessMessage, AdminLoading } from "../access-message";
import { CatalogWorkspace } from "@/components/admin/catalog-workspace";
import { TablesWorkspace } from "@/components/admin/tables-workspace";
import { OrdersBoard } from "@/components/admin/orders-board";
import { firstOrderPage } from "@/lib/ordering/employee-model";
import { InventoryWorkspace } from "@/components/admin/inventory-workspace";
import { isInventorySection } from "@/lib/inventory/model";
import { isUuid } from "@/lib/ordering/model";
import { AccountingInvoice, AccountingWorkspace } from "@/components/admin/accounting-workspace";
import { isAccountingSection, readAccountingFilters } from "@/lib/accounting/model";

type SectionParams = Promise<{ section: string }>;
type SectionQuery = Promise<Record<string, string | string[] | undefined>>;

export function generateStaticParams() {
  return reservedSections.map(({ href }) => ({ section: href.slice("/admin/".length) }));
}

async function SectionContent({ params, searchParams }: { params: SectionParams; searchParams: SectionQuery }) {
  const access = await getAdminAccess();
  if (access.status !== "allowed") return <AccessMessage status={access.status} />;

  const { section } = await params;
  const item = reservedSections.find(({ href }) => href === `/admin/${section}`);
  if (!item) notFound();
  if (item.roles && !item.roles.includes(access.employee.role)) return <AccessMessage status="forbidden" />;

  if (section === "orders") {
    const { data } = await access.supabase.rpc("phase7_orders", firstOrderPage);
    const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key } = process.env;
    if (!data) return <AccessMessage status="unavailable" />;
    return <OrdersBoard initial={data} employeeId={access.employee.id} role={access.employee.role} endpoint={url && key ? { url, key } : undefined} />;
  }
  if (section === "categories" || section === "products" || section === "toppings") {
    const { data } = await access.supabase.rpc("phase5_admin_menu");
    if (!data) return <AccessMessage status="unavailable" />;
    return <CatalogWorkspace key={section} catalog={data} mode={section === "categories" ? "category" : section === "products" ? "product" : "topping"} />;
  }
  if (section === "tables" || section === "qr") {
    const { data } = await access.supabase.rpc("phase5_admin_tables");
    if (!data) return <AccessMessage status="unavailable" />;
    return <TablesWorkspace key={section} tables={data} qrOnly={section === "qr"} />;
  }
  if (isInventorySection(section)) {
    const query = await searchParams;
    const id = section === "purchases" && isUuid(query.id) ? query.id : undefined;
    const ingredient = isUuid(query.ingredient) ? query.ingredient : undefined;
    const correction = section === "ingredients" && isUuid(query.correct) ? query.correct : undefined;
    const requested = Number(query.page);
    const page = !id && (section === "purchases" || section === "stock-movements")
      && Number.isInteger(requested) && requested >= 1 && requested <= 10_000 ? requested : 1;
    const { data } = await access.supabase.rpc("phase9_inventory_read", {
      p_section: section, p_id: id ?? null, p_page: page, p_ingredient: ingredient ?? null,
    });
    if (!data) return <AccessMessage status="unavailable" />;
    return <InventoryWorkspace section={section} title={item.label} data={data} role={access.employee.role}
      id={id} page={page} ingredient={ingredient} correction={correction} />;
  }
  if (isAccountingSection(section)) {
    const query = new URLSearchParams();
    for (const [name, value] of Object.entries(await searchParams)) {
      if (typeof value === "string") query.set(name, value);
    }
    const filter = readAccountingFilters(query, section);
    if (!filter) return <ErrorState title="Khoảng ngày hoặc bộ lọc chưa hợp lệ." />;
    const { data, error } = await access.supabase.rpc("phase10_accounting_read", { ...filter, p_section: section });
    if (error?.code === "42501") return <AccessMessage status="forbidden" />;
    if (error?.message === "INVALID_ACCOUNTING_INPUT") return <ErrorState title="Khoảng ngày hoặc bộ lọc chưa hợp lệ." />;
    if (!data) {
      if (!error && filter.p_id) notFound();
      return <AccessMessage status="unavailable" />;
    }
    if ("invoice" in data) return <AccountingInvoice data={data} filter={filter} />;
    const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short" }).format(new Date());
    return <AccountingWorkspace section={section} data={data} page={filter.p_page} today={today} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader title={item.label} />
      <Card className="py-4 shadow-panel">
        <EmptyState title="Phân hệ chưa mở" description="Phân hệ này sẽ được kết nối trong giai đoạn tương ứng." icon={item.icon} />
      </Card>
    </div>
  );
}

export default function SectionPage({ params, searchParams }: { params: SectionParams; searchParams: SectionQuery }) {
  return <Suspense fallback={<AdminLoading />}><SectionContent params={params} searchParams={searchParams} /></Suspense>;
}
