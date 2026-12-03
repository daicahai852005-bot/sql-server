import type { NextRequest } from "next/server";
import { accessError, employeeResponse } from "@/lib/auth/api-response";
import { authorizeEmployee } from "@/lib/auth/employee";
import { accountingOperators } from "@/lib/accounting/model";
import { accountingError, readExpense } from "@/lib/accounting/server";
import { readCheckoutBody, sameOrderOrigin } from "@/lib/ordering/server";

export async function POST(request: NextRequest) {
  if (!sameOrderOrigin(request)) return accessError("forbidden");
  const access = await authorizeEmployee(accountingOperators);
  if (access.status !== "allowed") return accessError(access.status);
  const input = readExpense(await readCheckoutBody(request));
  if (!input) return accountingError("INVALID_ACCOUNTING_INPUT");
  const { data, error } = await access.supabase.rpc("phase10_record_expense", input);
  if (error?.code === "42501") return accessError("forbidden");
  return data && !error ? employeeResponse({ code: "CP-" + data }) : accountingError(error?.message ?? "");
}
