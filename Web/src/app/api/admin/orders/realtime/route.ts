import type { NextRequest } from "next/server";
import { authorizeEmployee } from "@/lib/auth/employee";
import { accessError, employeeResponse } from "@/lib/auth/api-response";
import { orderReaders } from "@/lib/ordering/employee-model";

export async function GET(request: NextRequest) {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return accessError("forbidden");
  const access = await authorizeEmployee(orderReaders);
  if (access.status !== "allowed") return accessError(access.status);
  // getUser() above validates this request's cookie with Auth before the access JWT is read.
  const { data: { session }, error } = await access.supabase.auth.getSession();
  if (error || !session) return accessError("unauthenticated");
  return employeeResponse({ token: session.access_token, employeeId: access.employee.id, role: access.employee.role });
}
