import type { NextRequest } from "next/server";
import { accessError, employeeResponse } from "@/lib/auth/api-response";
import { authorizeEmployee } from "@/lib/auth/employee";
import { isReportSection, readAccountingFilters, reportReaders, type AccountingPage } from "@/lib/accounting/model";
import { accountingCsv, accountingError } from "@/lib/accounting/server";

export async function GET(request: NextRequest) {
  const access = await authorizeEmployee(reportReaders);
  if (access.status !== "allowed") return accessError(access.status);
  const query = request.nextUrl.searchParams;
  const section = query.get("type") ?? "profit";
  const format = query.get("format") ?? "json";
  if (!isReportSection(section) || (format !== "json" && format !== "csv")) return accountingError("INVALID_ACCOUNTING_INPUT");
  const filter = readAccountingFilters(query, section);
  if (!filter) return accountingError("INVALID_ACCOUNTING_INPUT");
  const { data, error } = await access.supabase.rpc("phase10_accounting_read", {
    ...filter, p_section: section, p_page: format === "csv" ? 0 : filter.p_page,
  }).returns<AccountingPage>();
  if (error?.code === "42501") return accessError("forbidden");
  if (error || !data) return accountingError(error?.message ?? "");
  if (format === "json") return employeeResponse(data);
  if (data.hasMore) return accountingError("EXPORT_LIMIT");
  const name = [section, data.mode, data.from, data.to].join("_");
  return new Response(accountingCsv(data.rows, data.mode === "demo"), { headers: {
    "Cache-Control": "private, no-store",
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${name}.csv"`,
  } });
}
