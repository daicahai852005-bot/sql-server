import type { NextRequest } from "next/server";
import { orderingData, orderingError, readCheckoutBody } from "@/lib/ordering/server";
import { paymentError } from "@/lib/ordering/payment-server";
import { receivePayOsNotice } from "@/lib/sqlserver/payos";
import { payOsClient } from "@/lib/sqlserver/payos-client";

export async function POST(request: NextRequest) {
  const client = payOsClient();
  if (!client) return orderingError("UNAVAILABLE");
  const body = await readCheckoutBody(request);
  if (!body || typeof body !== "object" || !("data" in body) || !("signature" in body) ||
      typeof body.signature !== "string" || !/^[a-f0-9]{64}$/i.test(body.signature))
    return paymentError("INVALID_PAYMENT");

  let data;
  try {
    data = await client.webhooks.verify(body as Parameters<typeof client.webhooks.verify>[0]);
  } catch {
    return paymentError("INVALID_PAYMENT");
  }
  if (data.code !== "00" || data.currency !== "VND" || !Number.isSafeInteger(data.orderCode) ||
      !Number.isSafeInteger(data.amount) || data.amount <= 0 || !/^[a-f0-9]{32}$/i.test(data.paymentLinkId))
    return paymentError("INVALID_PAYMENT");
  // payOS confirms the endpoint with a signed sample; codes outside this catalog change no order.
  try {
    await receivePayOsNotice(client, data);
    return orderingData({ received: true });
  } catch {
    return orderingError("UNAVAILABLE");
  }
}
