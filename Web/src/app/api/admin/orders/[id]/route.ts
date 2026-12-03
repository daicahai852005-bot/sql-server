import type { NextRequest } from "next/server";
import { authorizeEmployee } from "@/lib/auth/employee";
import { accessError, employeeResponse } from "@/lib/auth/api-response";
import { isOrderStatus, orderOperators, orderReaders } from "@/lib/ordering/employee-model";
import { orderEmployeeError } from "@/lib/ordering/employee-response";
import { isUuid } from "@/lib/ordering/model";
import { readCheckoutBody, sameOrderOrigin } from "@/lib/ordering/server";

type Route = { params: Promise<{ id: string }> };

export async function GET(_: NextRequest, { params }: Route) {
  const access = await authorizeEmployee(orderReaders);
  if (access.status !== "allowed") return accessError(access.status);
  const { id } = await params;
  if (!isUuid(id)) return orderEmployeeError("ORDER_NOT_FOUND");
  const { data, error } = await access.supabase.rpc("phase7_order_detail", { p_order: id });
  return error ? orderEmployeeError(error.message) : data ? employeeResponse(data) : orderEmployeeError("ORDER_NOT_FOUND");
}

export async function POST(request: NextRequest, { params }: Route) {
  if (!sameOrderOrigin(request)) return accessError("forbidden");
  const access = await authorizeEmployee(orderOperators);
  if (access.status !== "allowed") return accessError(access.status);
  const { id } = await params;
  const body = await readCheckoutBody(request);
  if (!isUuid(id) || !body || typeof body !== "object") return orderEmployeeError("INVALID_INPUT");
  const { expected, target, reason } = body as { expected?: unknown; target?: unknown; reason?: unknown };
  if (!isOrderStatus(expected) || !isOrderStatus(target)
    || (reason != null && (typeof reason !== "string" || reason.length > 250))) return orderEmployeeError("INVALID_INPUT");
  const { data, error } = await access.supabase.rpc("phase7_transition", {
    p_order: id, p_expected: expected, p_target: target, p_reason: typeof reason === "string" ? reason.trim() : null,
  });
  return error ? orderEmployeeError(error.message) : employeeResponse({ status: data });
}
