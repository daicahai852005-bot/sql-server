
import "server-only";
import type { EmployeeRole } from "@/lib/auth/employee";
import { accountingKinds, accountingOperators, invoiceReaders, isAccountingSection, isReportSection,
  readAccountingFilters, reportReaders, type AccountingSummary } from "@/lib/accounting/model";
import { pool, rows, SqlRule } from "./db";
import { notArchived, operationalRows } from "./test-archive";

type Entry = {
  kind: keyof typeof accountingKinds; code: string; at: string; amount: string; orderCode: string | null;
  related: string | null; invoiceCode: string | null; category: string | null; description: string | null; direction: string | null;
};

const ledger = `
  WITH allRows AS (
    SELECT N'INVOICE' kind,f.code,f.issued_at at,f.total amount,o.code orderCode,CAST(NULL AS nvarchar(max)) related,
      f.code invoiceCode,CAST(NULL AS nvarchar(max)) category,CAST(NULL AS nvarchar(max)) description,
      CAST(NULL AS nvarchar(8)) direction, o.id orderId,CAST(NULL AS bit) simulated
    FROM dbo.invoices f JOIN ${operationalRows("orders")} o ON o.id=f.order_id
    UNION ALL
    SELECT a.kind,
      CASE WHEN a.kind=N'OPERATING_EXPENSE' THEN CONVERT(varchar(36),e.id) WHEN a.kind=N'REVENUE' THEN f.code ELSE a.event_key END,
      a.recognized_at,a.amount,o.code,ref.code,f.code,e.category,COALESCE(e.description,d.reason),NULL,o.id,NULL
    FROM dbo.accounting_events a
    LEFT JOIN dbo.invoice_adjustments d ON d.id=a.adjustment_id
    LEFT JOIN dbo.orders o ON o.id=COALESCE(a.order_id,(SELECT order_id FROM dbo.invoices WHERE id=d.invoice_id))
    LEFT JOIN dbo.invoices f ON f.order_id=o.id
    LEFT JOIN dbo.expenses e ON e.id=a.expense_id
    LEFT JOIN dbo.cash_vouchers ref ON ref.payment_id=d.payment_id
    WHERE a.kind IN (N'REVENUE',N'REVENUE_ADJUSTMENT',N'COGS',N'WASTE',N'WASTE_REVERSAL',N'OPERATING_EXPENSE')
      AND ${notArchived("orders", "o.id")} AND ${notArchived("expenses", "a.expense_id")}
    UNION ALL
    SELECT CASE WHEN v.category IN (N'CUSTOMER_COLLECTION',N'CUSTOMER_REFUND',N'SUPPLIER_PAYMENT',N'OPERATING_PAYMENT') THEN v.category
        WHEN p.kind=N'CHARGE' THEN N'CUSTOMER_COLLECTION' WHEN p.kind=N'REFUND' THEN N'CUSTOMER_REFUND' ELSE N'OTHER_CASH' END,
      v.code,v.posted_at,v.amount,o.code,COALESCE(r.code,CONVERT(varchar(36),e.id)),f.code,NULL,NULL,v.direction,o.id,p.simulated
    FROM dbo.cash_vouchers v LEFT JOIN dbo.payments p ON p.id=v.payment_id LEFT JOIN dbo.orders o ON o.id=p.order_id
    LEFT JOIN dbo.invoices f ON f.order_id=o.id LEFT JOIN dbo.expenses e ON e.id=v.expense_id LEFT JOIN dbo.purchase_receipts r ON r.id=v.receipt_id
    WHERE ${notArchived("orders", "p.order_id")} AND ${notArchived("expenses", "v.expense_id")}
      AND ${notArchived("purchase_receipts", "v.receipt_id")}
  )
  SELECT a.kind,a.code,CONVERT(varchar(35),a.at,127) at,CONVERT(varchar(25),a.amount) amount,a.orderCode,
    a.related,a.invoiceCode,a.category,a.description,a.direction
  FROM allRows a CROSS APPLY (SELECT CONVERT(date,SWITCHOFFSET(a.at,'+07:00')) day) d
  WHERE d.day>=@from AND d.day<=@to
    AND (CASE WHEN COALESCE(a.simulated,0)=1 OR (a.simulated IS NULL AND EXISTS
      (SELECT 1 FROM dbo.payments p WHERE p.order_id=a.orderId AND p.status=N'CONFIRMED' AND p.kind=N'CHARGE' AND p.simulated=1))
      THEN 'demo' ELSE 'actual' END)=@mode
  ORDER BY a.at DESC,a.code`;

function summary(entries: Entry[]): AccountingSummary {
  const sum = (kind: Entry["kind"], direction?: string) => entries.reduce((total, row) =>
    total + (row.kind === kind && (!direction || row.direction === direction) ? BigInt(row.amount) : BigInt(0)), BigInt(0));
  const revenue = sum("REVENUE"), adjustments = sum("REVENUE_ADJUSTMENT"), cogs = sum("COGS"), waste = sum("WASTE") + sum("WASTE_REVERSAL");
  const expenses = sum("OPERATING_EXPENSE"), netRevenue = revenue - adjustments, grossProfit = netRevenue - cogs;
  const collected = sum("CUSTOMER_COLLECTION"), refunded = sum("CUSTOMER_REFUND"), netCollections = collected - refunded;
  const supplierPayments = sum("SUPPLIER_PAYMENT"), operatingPayments = sum("OPERATING_PAYMENT");
  const otherIn = sum("OTHER_CASH", "IN"), otherOut = sum("OTHER_CASH", "OUT");
  const totals = {
    revenue, adjustments, netRevenue, cogs, grossProfit, expenses, waste, profit: grossProfit - waste - expenses,
    collected, refunded, netCollections, supplierPayments, operatingPayments, otherIn, otherOut,
    netCash: netCollections - supplierPayments - operatingPayments + otherIn - otherOut,
  };
  return Object.fromEntries(Object.entries(totals).map(([key, amount]) => [key, amount.toString()])) as AccountingSummary;
}

export async function staffFinance(section: string, query: URLSearchParams, role: EmployeeRole) {
  if (!isAccountingSection(section)) throw new SqlRule("SECTION_NOT_FOUND");
  const allowed: readonly EmployeeRole[] = section === "invoices" ? invoiceReaders :
    isReportSection(section) ? reportReaders : accountingOperators;
  if (!allowed.includes(role)) throw new SqlRule("FORBIDDEN");

  const filter = readAccountingFilters(query, section);
  if (!filter || !filter.p_from || !filter.p_to) throw new SqlRule("INVALID_INPUT");

  const entries = await rows<Entry>(await pool(), ledger, { from: filter.p_from, to: filter.p_to, mode: filter.p_mode });
  const list = entries.filter(row => {
    switch (section) {
      case "invoices": return row.kind === "INVOICE";
      case "expenses": return row.kind === "OPERATING_EXPENSE";
      case "cash-receipts": return row.direction === "IN";
      case "cash-payments": return row.direction === "OUT";
      case "revenue": return row.kind === "REVENUE" || row.kind === "REVENUE_ADJUSTMENT";
      case "cost-of-goods": return row.kind === "COGS" || row.kind === "WASTE" || row.kind === "WASTE_REVERSAL";
      case "profit": return row.kind !== "INVOICE";
    }
  });
  return {
    summary: isReportSection(section) ? summary(entries) : null,
    rows: list.map(row => ({ ...row, label: accountingKinds[row.kind] ?? row.kind })),
  };
}
