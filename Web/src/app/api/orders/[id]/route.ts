import type { NextRequest } from "next/server";
import { isUuid } from "@/lib/ordering/model";
import { orderingClient, orderingData, orderingError, sessionHash } from "@/lib/ordering/server";

import { SqlRule, sqlServerMode } from "@/lib/sqlserver/db";
import { trackSqlOrder } from "@/lib/sqlserver/orders";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const hash = sessionHash(request);
  if (!hash) return orderingError("INVALID_SESSION");
  const { id } = await params;
  if (!isUuid(id)) return orderingError("ORDER_NOT_FOUND");
  if (sqlServerMode) {
    try { return orderingData(await trackSqlOrder(hash, id)); }
    catch (issue) { return orderingError(issue instanceof SqlRule ? issue.code : "UNAVAILABLE"); }
  }
  const client = orderingClient();
  if (!client) return orderingError("UNAVAILABLE");
  const result = await client.rpc("phase6_track_order", { p_hash: hash, p_order: id });
  if (result.error) return orderingError("UNAVAILABLE");
  return result.data ? orderingData(result.data) : orderingError("ORDER_NOT_FOUND");
}
