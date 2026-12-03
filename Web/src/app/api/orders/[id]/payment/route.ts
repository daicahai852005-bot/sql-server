import type { NextRequest } from "next/server";
import { isUuid } from "@/lib/ordering/model";
import { parseCustomerPayment, paymentError, requestCustomerPayment } from "@/lib/ordering/payment-server";
import { orderingClient, orderingData, orderingError, readCheckoutBody, sameOrderOrigin, sessionHash } from "@/lib/ordering/server";

import { SqlRule, sqlServerMode } from "@/lib/sqlserver/db";
import { customerSqlPayment } from "@/lib/sqlserver/payments";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrderOrigin(request)) return orderingError("FORBIDDEN");
  const hash = sessionHash(request);
  if (!hash) return orderingError("INVALID_SESSION");
  const { id } = await params;
  if (!isUuid(id)) return orderingError("ORDER_NOT_FOUND");
  const input = parseCustomerPayment(await readCheckoutBody(request));
  if (!input) return paymentError("INVALID_PAYMENT");
  if (sqlServerMode) {
    try { return orderingData(await customerSqlPayment(hash, id, input)); }
    catch (issue) { return issue instanceof SqlRule ? paymentError(issue.code) : orderingError("UNAVAILABLE"); }
  }
  const client = orderingClient();
  if (!client) return orderingError("UNAVAILABLE");
  const { data, error } = await requestCustomerPayment(client, { p_hash: hash, p_order: id, p_key: input.key }, input);
  return error ? paymentError(error.message) : orderingData(data);
}
