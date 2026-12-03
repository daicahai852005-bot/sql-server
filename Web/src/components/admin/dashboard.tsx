import { Banknote, ChartNoAxesCombined, ClipboardList, Package, ReceiptText, Table2, TrendingUp, Wallet, type LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/state";
import { cn } from "@/lib/utils";
import { RevenueChart, type RevenuePoint } from "./revenue-chart";
import { activeStatuses, orderLabels, type OrderPage, type OrderSummary } from "@/lib/ordering/employee-model";
import type { DiningTable } from "@/lib/catalog/types";
import { menuPrice } from "@/lib/catalog/presentation";

const metrics = [
  { label: "Doanh thu ghi nhận", description: "Theo đơn đã hoàn thành", icon: TrendingUp, primary: true },
  { label: "Tiền thực thu", description: "Theo giao dịch xác nhận", icon: Banknote },
  { label: "Số đơn hàng", description: "Trong phạm vi được phép xem", icon: ReceiptText },
  { label: "Giá vốn hàng bán", description: "Theo đơn đã hoàn thành", icon: Package },
  { label: "Lợi nhuận gộp", description: "Doanh thu thuần trừ giá vốn", icon: Wallet },
];

export function Dashboard({ orders, tables }: { orders?: OrderPage; tables?: DiningTable[] }) {
  const count = orders && Object.values(orders.counts).reduce((sum, quantity) => sum + quantity, 0);
  return (
    <div className="space-y-6">
      <PageHeader title="Tổng quan" description="Theo dõi doanh thu, tiền thu và vận hành quán." />
      <section aria-label="Chỉ số hoạt động" className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-5">
        {metrics.map(({ label, description, icon: Icon, primary }) => (
          <Card key={label} className={cn(
            "gap-0 overflow-hidden px-3.5 py-4 shadow-panel sm:p-4",
            primary && "col-span-2 border-primary bg-primary text-primary-foreground md:col-span-1",
          )}>
            <span className={cn("mb-3 grid size-8 place-items-center rounded-md bg-accent text-terracotta", primary && "bg-white/14 text-cream")}>
              <Icon aria-hidden="true" className="size-4" strokeWidth={1.8} />
            </span>
            <h2 className={cn("text-[0.75rem] leading-snug font-semibold", primary ? "text-cream" : "text-foreground")}>{label}</h2>
            <span className={cn("mt-1 text-2xl leading-tight font-semibold", primary ? "text-white" : "text-espresso")}
              aria-hidden={label !== "Số đơn hàng" || count === undefined}>{label === "Số đơn hàng" ? count ?? "—" : "—"}</span>
            {(label !== "Số đơn hàng" || count === undefined) && <span className="sr-only">Chưa có dữ liệu</span>}
            <p className={cn("mt-1 text-[0.67rem] leading-relaxed", primary ? "text-cream/90" : "text-muted-foreground")}>{description}</p>
          </Card>
        ))}
      </section>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(17rem,1fr)]">
        <div className="min-w-0 space-y-4">
          <RevenuePanel />
          <RecentOrders orders={orders?.orders.slice(0, 6)} />
        </div>
        <div className="grid min-w-0 auto-rows-min gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <OperationalPanel title="Cảnh báo tồn kho" emptyTitle="Chưa có dữ liệu tồn kho" description="Cảnh báo dựa trên lượng tồn khả dụng." icon={Package} />
          {orders && <Card className="gap-0 py-0 shadow-panel">
            <PanelHeading title="Đơn đang xử lý" icon={ClipboardList} />
            <dl className="space-y-2 px-5 pb-5 text-sm">{activeStatuses.map((status) => <div key={status} className="flex justify-between gap-2">
              <dt>{orderLabels[status]}</dt><dd className="font-semibold tabular-nums">{orders.counts[status] ?? 0}</dd>
            </div>)}</dl>
          </Card>}
          {tables?.length ? <Card className="gap-0 py-0 shadow-panel">
            <PanelHeading title="Trạng thái bàn" icon={Table2} />
            <dl className="space-y-2 px-5 pb-5 text-sm">
              <div className="flex justify-between gap-2"><dt>Bàn hoạt động</dt><dd>{tables.filter(({ active }) => active).length}</dd></div>
              <div className="flex justify-between gap-2"><dt>Phiên QR mở</dt><dd>{tables.filter(({ sessionStatus }) => sessionStatus === "open").length}</dd></div>
              <div className="flex justify-between gap-2"><dt>Bàn có đơn đang xử lý</dt><dd>{tables.filter(({ activeOrders, pendingOrders }) => (activeOrders ?? 0) + (pendingOrders ?? 0) > 0).length}</dd></div>
            </dl>
          </Card> : <OperationalPanel title="Trạng thái bàn" emptyTitle="Chưa có dữ liệu bàn" description="Theo dõi phiên QR và đơn đang xử lý." icon={Table2} />}
        </div>
      </div>
    </div>
  );
}

function PanelHeading({ title, icon: Icon, description }: { title: string; icon: LucideIcon; description?: string }) {
  return (
    <header className="flex items-start gap-3 px-4 py-4 sm:px-5">
      <span className="grid size-8 shrink-0 place-items-center rounded-md bg-muted text-coffee">
        <Icon aria-hidden="true" className="size-4" strokeWidth={1.75} />
      </span>
      <div className="min-w-0">
        <h2 className="text-sm font-semibold text-espresso">{title}</h2>
        {description && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p>}
      </div>
    </header>
  );
}

export function RevenuePanel({ data = [] }: { data?: RevenuePoint[] }) {
  return (
    <Card className="min-w-0 gap-0 py-0 shadow-panel">
      <PanelHeading title="Doanh thu theo thời gian" description="Doanh thu phát sinh từ các đơn đã hoàn thành" icon={ChartNoAxesCombined} />
      <div className="px-4 pb-4 sm:px-5 sm:pb-5">
        {data.length > 0 ? <RevenueChart data={data} /> : (
          <div className="chart-paper grid min-h-52 place-items-center rounded-md border border-border bg-background/65 sm:min-h-60">
            <EmptyState title="Chưa có dữ liệu doanh thu" description="Biểu đồ sẽ hiển thị khi có dữ liệu ghi nhận theo kỳ." icon={ChartNoAxesCombined} className="mx-3 rounded-md border border-border bg-card px-4 py-5 shadow-panel sm:px-6" />
          </div>
        )}
      </div>
    </Card>
  );
}

export function RecentOrders({ orders }: { orders?: OrderSummary[] }) {
  return (
    <Card className="gap-0 py-0 shadow-panel">
      <PanelHeading title="Đơn gần đây" icon={ClipboardList} />
      <div aria-hidden="true" className="grid grid-cols-3 gap-2 border-y border-border bg-muted/70 px-4 py-2.5 text-[0.68rem] font-semibold text-muted-foreground sm:px-5">
        <span>Mã đơn</span><span>Trạng thái</span><span className="text-right">Tổng tiền</span>
      </div>
      {orders?.length ? <ul className="divide-y px-4 pb-2 sm:px-5">
        {orders.map((order) => <li key={order.id} className="grid grid-cols-3 items-center gap-2 py-3 text-xs">
          <span className="font-semibold">{order.code}<span className="block font-normal text-muted-foreground">{order.table ?? "POS"}</span></span>
          <span>{orderLabels[order.status]}</span><span className="text-right tabular-nums">{menuPrice(order.total)}</span>
        </li>)}
      </ul> : <EmptyState title="Chưa có đơn để hiển thị" icon={ClipboardList} className="py-5" />}
    </Card>
  );
}

export function OperationalPanel({ title, emptyTitle, description, icon }: {
  title: string; emptyTitle: string; description: string; icon: LucideIcon;
}) {
  return (
    <Card className="gap-0 py-0 shadow-panel">
      <PanelHeading title={title} icon={icon} />
      <div className="px-4 pb-4 sm:px-5 sm:pb-5">
        <EmptyState title={emptyTitle} description={description} icon={icon} className="rounded-md border border-dashed border-border bg-background/50 py-5" />
      </div>
    </Card>
  );
}
