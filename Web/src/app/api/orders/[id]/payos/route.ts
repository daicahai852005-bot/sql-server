import type { NextRequest } from "next/server";
import { isUuid } from "@/lib/ordering/model";
import { paymentError } from "@/lib/ordering/payment-server";
import { orderingData, orderingError, readCheckoutBody, sameOrderOrigin, sessionHash } from "@/lib/ordering/server";
import { SqlRule, sqlServerMode } from "@/lib/sqlserver/db";
import { checkPayOsCheckout, openPayOsCheckout } from "@/lib/sqlserver/payos";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!sqlServerMode || !sameOrderOrigin(request)) return orderingError("FORBIDDEN");
  const hash = sessionHash(request);
  if (!hash) return orderingError("INVALID_SESSION");
  const { id } = await params;
  if (!isUuid(id)) return orderingError("ORDER_NOT_FOUND");
  const body = await readCheckoutBody(request, 1024);
  if (!body || typeof body !== "object" || !("action" in body) ||
    (body.action !== "open" && body.action !== "check")) return paymentError("INVALID_PAYMENT");
  try {
    return orderingData(await (body.action === "open" ? openPayOsCheckout(hash, id) : checkPayOsCheckout(hash, id)));
  } catch (issue) {
    if (issue instanceof SqlRule) return issue.code === "INVALID_SESSION" ? orderingError(issue.code) : paymentError(issue.code);
    return orderingError("UNAVAILABLE");
  }
}
