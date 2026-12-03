import type { NextRequest } from "next/server";
import { authorizeEmployee } from "@/lib/auth/employee";
import { accessError, employeeResponse } from "@/lib/auth/api-response";
import { orderReaders, readOrderFilters } from "@/lib/ordering/employee-model";
import { orderEmployeeError } from "@/lib/ordering/employee-response";

export async function GET(request: NextRequest) {
  const access = await authorizeEmployee(orderReaders);
  if (access.status !== "allowed") return accessError(access.status);
  const filters = readOrderFilters(request.nextUrl.searchParams);
  if (!filters) return orderEmployeeError("INVALID_FILTER");
  const { data, error } = await access.supabase.rpc("phase7_orders", filters);
  return error ? orderEmployeeError(error.message) : employeeResponse({
    ...data, viewer: { id: access.employee.id, role: access.employee.role },
  });
}
