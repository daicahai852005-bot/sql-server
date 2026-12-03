import type { NextRequest } from "next/server";
import { parseCheckout } from "@/lib/ordering/model";
import { orderingClient, orderingData, orderingError, readCheckoutBody, sameOrderOrigin, sessionHash } from "@/lib/ordering/server";

import { SqlRule, sqlServerMode } from "@/lib/sqlserver/db";
import { sqlCheckout } from "@/lib/sqlserver/orders";

export async function POST(request: NextRequest) {
  if (!sameOrderOrigin(request)) return orderingError("FORBIDDEN");
  const hash = sessionHash(request);
  if (!hash) return orderingError("INVALID_SESSION");
  const input = parseCheckout(await readCheckoutBody(request));
  if (!input) return orderingError("INVALID_CART");
  if (sqlServerMode) {
    try { return orderingData(await sqlCheckout(hash, input)); }
    catch (issue) { return orderingError(issue instanceof SqlRule ? issue.code : "UNAVAILABLE"); }
  }
  const client = orderingClient();
  if (!client) return orderingError("UNAVAILABLE");
  const session = await client.rpc("phase6_session", { p_hash: hash });
  if (session.error) return orderingError("UNAVAILABLE");
  if (session.data?.id !== input.sessionId) return orderingError("INVALID_SESSION");
  // Separate transaction and lock order. Cron also releases holds in the absence of traffic.
  const released = await client.rpc("phase6_release_expired", { p_limit: 50 });
  if (released.error) return orderingError("UNAVAILABLE");
  const result = await client.rpc("phase6_checkout", {
    p_hash: hash, p_session_id: input.sessionId, p_key: input.key, p_items: input.items, p_quote: input.quote,
  });
  if (result.error) return orderingError(result.error.message);
  return orderingData(result.data);
}
