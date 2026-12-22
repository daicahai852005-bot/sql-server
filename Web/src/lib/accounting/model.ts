import type { EmployeeRole } from "@/lib/auth/employee";
import type { LineSummary } from "@/lib/ordering/model";
import { isUuid } from "@/lib/ordering/model";
import type { InternalInvoice } from "@/lib/ordering/payment-model";

export const invoiceReaders = ["ADMIN", "MANAGER", "CASHIER", "ACCOUNTANT"] as const satisfies readonly EmployeeRole[];
export const accountingOperators = ["ADMIN", "ACCOUNTANT"] as const satisfies readonly EmployeeRole[];
export const reportReaders = ["ADMIN", "MANAGER", "ACCOUNTANT"] as const satisfies readonly EmployeeRole[];

export const reportSections = ["revenue", "cost-of-goods", "profit"] as const;
export const accountingSections = ["invoices", "cash-receipts", "cash-payments", "expenses", ...reportSections] as const;
export type ReportSection = (typeof reportSections)[number];
export type AccountingSection = (typeof accountingSections)[number];
export type AccountingMode = "actual" | "demo";
export type AccountingFilters = {
  p_from: string | null; p_to: string | null; p_mode: AccountingMode; p_page: number; p_id: string | null;
};

export function isReportSection(value: string): value is ReportSection {
  return reportSections.some((section) => section === value);
}

export function isAccountingSection(value: string): value is AccountingSection {
  return accountingSections.some((section) => section === value);
}

export function isBusinessDate(value: unknown): value is string {
  return typeof value === "string" && /^20\d{2}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value))
    && new Date(value).toISOString().slice(0, 10) === value;
}

export function readAccountingFilters(query: URLSearchParams, section: AccountingSection): AccountingFilters | null {
  const from = query.get("from") || null;
  const to = query.get("to") || null;
  const mode = query.get("mode") ?? "actual";
  const id = query.get("id");
  const page = Number(query.get("page") ?? 1);
  if ((from && !isBusinessDate(from)) || (to && !isBusinessDate(to))
    || (from && to && (to < from || Date.parse(to) - Date.parse(from) > 365 * 86_400_000))
    || (mode !== "actual" && mode !== "demo") || (section === "expenses" && mode !== "actual")
    || (id !== null && (section !== "invoices" || !isUuid(id)))
    || !Number.isInteger(page) || page < 1 || page > 10000) return null;
  return { p_from: from, p_to: to, p_mode: mode, p_page: page, p_id: id };
}

export const accountingKinds = {
  INVOICE: "Hóa đơn nội bộ",
  REVENUE: "Doanh thu ghi nhận",
  REVENUE_ADJUSTMENT: "Giảm trừ doanh thu",
  COGS: "Giá vốn bán hàng",
  WASTE: "Hao tổn sau pha chế",
  WASTE_REVERSAL: "Hoàn hao tổn khi hủy đơn",
  OPERATING_EXPENSE: "Chi phí vận hành",
  CUSTOMER_COLLECTION: "Thu từ khách",
  CUSTOMER_REFUND: "Hoàn tiền khách",
  SUPPLIER_PAYMENT: "Trả nhà cung cấp",
  OPERATING_PAYMENT: "Chi trả vận hành",
  OTHER_CASH: "Thu hoặc chi khác",
} as const;

export type AccountingRow = {
  id: string; kind: keyof typeof accountingKinds; at: string; amount: string; code: string;
  orderCode: string | null; relatedCode: string | null; invoiceId: string | null;
  category: string | null; description: string | null; direction: "IN" | "OUT" | null;
};

export const salesMetrics = {
  revenue: "Doanh thu ghi nhận", adjustments: "Giảm trừ doanh thu", netRevenue: "Doanh thu thuần",
  cogs: "Giá vốn bán hàng", grossProfit: "Lãi gộp", expenses: "Chi phí vận hành", waste: "Hao tổn",
  profit: "Lãi sau chi phí và hao tổn",
} as const;
export const cashMetrics = {
  collected: "Thu từ khách", refunded: "Hoàn tiền khách", netCollections: "Thu ròng từ khách",
  supplierPayments: "Trả nhà cung cấp", operatingPayments: "Chi trả vận hành",
  otherIn: "Thu khác", otherOut: "Chi khác", netCash: "Dòng tiền ròng",
} as const;

export type AccountingSummary = Record<keyof typeof salesMetrics | keyof typeof cashMetrics, string>;
export type AccountingPage = {
  from: string; to: string; mode: AccountingMode; rows: AccountingRow[]; hasMore: boolean; summary: AccountingSummary | null;
};
export type InvoiceDetail = {
  invoice: InternalInvoice; lines: LineSummary[]; orderCode: string; simulated: boolean;
  adjustments: { code: string; at: string; amount: string; reason: string; voucher: string | null }[];
};

export type ExpenseInput = { category: string; amount: string; date: string; description: string };
export type DisbursementInput = { kind: "SUPPLIER_PAYMENT" | "OPERATING_PAYMENT"; code: string; amount: string; confirmed: true };
