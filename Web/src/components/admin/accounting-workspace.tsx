import Link from "next/link";
import { ArrowLeft, Download, FileText } from "lucide-react";
import { InternalInvoiceView } from "@/components/order-documents";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/state";
import { displayExpiry, menuPrice } from "@/lib/catalog/presentation";
import {
  accountingKinds, cashMetrics, isReportSection, salesMetrics,
  type AccountingFilters, type AccountingPage, type AccountingRow, type AccountingSection, type InvoiceDetail, type AccountingSummary,
} from "@/lib/accounting/model";
import { DisbursementForm, ExpenseForm } from "./accounting-forms";

const pageTitles: Record<AccountingSection, string> = {
  invoices: "Hóa đơn nội bộ",
  "cash-receipts": "Phiếu thu",
  "cash-payments": "Phiếu chi",
  expenses: "Chi phí vận hành",
  revenue: "Báo cáo doanh thu",
  "cost-of-goods": "Giá vốn và hao tổn",
  profit: "Kết quả kinh doanh và dòng tiền",
};

function pageUrl(section: AccountingSection, filter: AccountingFilters, page: number) {
  const query = new URLSearchParams({ mode: filter.p_mode, page: String(page) });
  if (filter.p_from) query.set("from", filter.p_from);
  if (filter.p_to) query.set("to", filter.p_to);
  return `/admin/${section}?${query}`;
}

function Metrics({ title, items, summary }: { title: string; items: Partial<Record<keyof AccountingSummary, string>>;
  summary: AccountingSummary }) {
  return <section className="space-y-3">
    <h2 className="font-semibold text-espresso">{title}</h2>
    <dl className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
      {Object.entries(items).map(([key, label]) => <Card key={key} className="gap-1 rounded-lg p-3 shadow-panel sm:p-4">
        <dt className="text-sm text-muted-foreground">{label}</dt>
        <dd className="break-words text-base font-semibold tabular-nums text-espresso sm:text-xl">
          {menuPrice(summary[key as keyof AccountingSummary])}
        </dd>
      </Card>)}
    </dl>
  </section>;
}

export function AccountingInvoice({ data, filter }: { data: InvoiceDetail; filter: AccountingFilters }) {
  return <div className="max-w-3xl space-y-5">
    <Button asChild variant="outline"><Link href={pageUrl("invoices", filter, filter.p_page)}>
      <ArrowLeft aria-hidden /> Danh sách hóa đơn
    </Link></Button>
    <PageHeader title={`Đơn ${data.orderCode}`} action={data.simulated ? <Badge variant="secondary">Thanh toán mô phỏng</Badge> : undefined} />
    <InternalInvoiceView invoice={data.invoice} lines={data.lines} />
    {data.adjustments.length > 0 && <section className="space-y-3">
      <h2 className="font-semibold text-espresso">Chứng từ điều chỉnh</h2>
      {data.adjustments.map((entry) => <Card key={entry.code} className="gap-2 p-4 shadow-panel">
        <div className="flex flex-wrap justify-between gap-2">
          <p className="break-all text-sm font-semibold">{entry.code}</p>
          <p className="font-semibold tabular-nums">{menuPrice(entry.amount)}</p>
        </div>
        <p className="break-words text-sm">{entry.reason}</p>
        <p className="break-words text-xs text-muted-foreground">{displayExpiry(entry.at)}{entry.voucher && ` · Phiếu chi ${entry.voucher}`}</p>
      </Card>)}
    </section>}
  </div>;
}

function SourceReference({ row }: { row: AccountingRow }) {
  return <>
    {row.orderCode && <p>Đơn {row.orderCode}</p>}
    {row.relatedCode && (row.kind === "COGS" || row.kind === "WASTE"
      ? <details className="text-xs"><summary className="cursor-pointer text-coffee">Dòng xuất đã ghi</summary>
        <ul className="mt-1 space-y-1">{row.relatedCode.split(", ").map((key) => <li key={key} className="break-all">{key}</li>)}</ul>
      </details>
      : <p className="break-all text-xs text-muted-foreground">{row.relatedCode}</p>)}
  </>;
}

export function AccountingWorkspace({ section, data, page, today }: {
  section: AccountingSection; data: AccountingPage; page: number; today: string;
}) {
  const { from, to, mode } = data;
  const filter = { p_from: from, p_to: to, p_mode: mode, p_page: page, p_id: null };
  const demo = mode === "demo";
  const report = isReportSection(section);
  return <div className="min-w-0 space-y-6">
    <PageHeader title={pageTitles[section]} description={demo ? "Dữ liệu mô phỏng phục vụ trình bày học thuật."
      : section === "profit" ? "Đối chiếu kết quả kinh doanh và các chứng từ thu chi theo ngày ghi nhận." : undefined}
      action={report && <Button asChild variant="outline"><a href={`/api/admin/reports?${new URLSearchParams({
        from, to, mode, type: section, format: "csv",
      })}`}><Download aria-hidden /> Xuất CSV</a></Button>} />
    <form action={`/admin/${section}`} className="grid items-end gap-3 rounded-xl border bg-card p-4 shadow-panel min-[360px]:grid-cols-2 sm:flex sm:flex-wrap">
      <label className="grid min-w-0 gap-1.5 text-sm">Từ ngày
        <Input name="from" type="date" className="h-11 min-w-0" required defaultValue={from} />
      </label>
      <label className="grid min-w-0 gap-1.5 text-sm">Đến ngày
        <Input name="to" type="date" className="h-11 min-w-0" required defaultValue={to} />
      </label>
      {section !== "expenses" && <label className="grid gap-1.5 text-sm">Phạm vi
        <select name="mode" defaultValue={mode} className="h-11 rounded-md border border-input bg-background px-3 text-sm">
          <option value="actual">Thực tế</option><option value="demo">Mô phỏng</option>
        </select>
      </label>}
      <Button type="submit" className="h-11">Lọc</Button>
      <p className="w-full text-xs text-muted-foreground min-[360px]:col-span-2">Ngày theo giờ Việt Nam (UTC+07:00).</p>
    </form>
    {section === "expenses" && <ExpenseForm today={today} />}
    {section === "cash-payments" && !demo && <DisbursementForm />}
    {data.summary && <Metrics title="Kết quả kinh doanh" summary={data.summary} items={
      section === "revenue" ? { revenue: salesMetrics.revenue, adjustments: salesMetrics.adjustments, netRevenue: salesMetrics.netRevenue }
        : section === "cost-of-goods" ? { cogs: salesMetrics.cogs, waste: salesMetrics.waste } : salesMetrics
    } />}
    {data.summary && section === "profit" && <Metrics title={demo ? "Thu chi mô phỏng" : "Dòng tiền thực tế"}
      summary={data.summary} items={cashMetrics} />}
    {data.rows.length === 0 ? <Card className="p-4 shadow-panel"><EmptyState icon={FileText}
      title="Chưa có chứng từ" description="Chọn khoảng ngày hoặc phạm vi khác để tìm chứng từ." /></Card> :
      <section className="space-y-3" aria-label="Chứng từ nguồn">
        <h2 className="font-semibold text-espresso">Chứng từ nguồn</h2>
        <div className="rounded-xl border bg-card shadow-panel">
          <table className="w-full table-fixed text-left text-sm md:table-auto">
            <thead className="border-b bg-muted/50 text-muted-foreground"><tr>
              <th scope="col" className="px-4 py-3 font-medium">Chứng từ</th>
              <th scope="col" className="hidden px-4 py-3 font-medium md:table-cell">Ngày ghi</th>
              <th scope="col" className="hidden px-4 py-3 font-medium md:table-cell">Liên kết nghiệp vụ</th>
              <th scope="col" className="w-28 px-4 py-3 text-right font-medium md:w-auto">Số tiền</th>
            </tr></thead>
            <tbody className="divide-y">
              {data.rows.map((row) => <tr key={row.id}>
                <td className="max-w-60 px-4 py-3 align-top">
                  <p className="font-medium">{row.category ?? accountingKinds[row.kind]}</p>
                  {row.invoiceId ? <Link className="break-all text-coffee underline underline-offset-4"
                    href={`${pageUrl("invoices", filter, 1)}&id=${row.invoiceId}`}>{row.code}</Link>
                    : <p className="break-all text-muted-foreground">{row.code}</p>}
                  {row.description && <p className="break-words text-muted-foreground">{row.description}</p>}
                  <div className="mt-2 space-y-1 text-xs text-muted-foreground md:hidden">
                    <time dateTime={row.at}>{displayExpiry(row.at)}</time>
                    <SourceReference row={row} />
                  </div>
                </td>
                <td className="hidden whitespace-nowrap px-4 py-3 align-top md:table-cell">
                  <time dateTime={row.at}>{displayExpiry(row.at)}</time>
                </td>
                <td className="hidden max-w-60 px-4 py-3 align-top md:table-cell">
                  <SourceReference row={row} />
                  {!row.orderCode && !row.relatedCode && <span aria-hidden>—</span>}
                </td>
                <td className="break-words px-4 py-3 text-right align-top font-semibold tabular-nums">{menuPrice(row.amount)}</td>
              </tr>)}
            </tbody>
          </table>
        </div>
      </section>}
    {(page > 1 || data.hasMore) && <nav aria-label="Phân trang chứng từ" className="flex flex-wrap items-center gap-2">
      {page > 1 && <Button asChild variant="outline"><Link href={pageUrl(section, filter, page - 1)}>Trang trước</Link></Button>}
      <span className="px-2 text-sm text-muted-foreground">Trang {page}</span>
      {data.hasMore && page < 10000 && <Button asChild variant="outline"><Link href={pageUrl(section, filter, page + 1)}>Trang sau</Link></Button>}
    </nav>}
  </div>;
}
