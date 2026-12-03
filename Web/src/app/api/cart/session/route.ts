import type { NextRequest } from "next/server";
import { customerCookie, resolveTableToken } from "@/lib/catalog/public";
import { orderingClient, orderingData, orderingError, sessionHash } from "@/lib/ordering/server";

import { sqlServerMode } from "@/lib/sqlserver/db";
import { getSqlCartSession } from "@/lib/sqlserver/catalog";

export async function GET(request: NextRequest) {
  const hash = sessionHash(request);
  if (!hash) return orderingError("INVALID_SESSION");
  if (sqlServerMode) {
    try {
      const session = await getSqlCartSession(hash);
      return session ? orderingData(session) : orderingError("INVALID_SESSION");
    } catch { return orderingError("UNAVAILABLE"); }
  }
  const client = orderingClient();
  const result = await client?.rpc("phase6_session", { p_hash: hash });
  if (result && !result.error) {
    return result.data ? orderingData(result.data) : orderingError("INVALID_SESSION");
  }
  // The public QR lookup may identify the table for display during an
  // ordering outage. Only phase6_session can open a cart for that scope.
  const table = await resolveTableToken(request.cookies.get(customerCookie)?.value ?? null);
  if (table.status !== "valid" && table.status !== "unavailable") return orderingError("INVALID_SESSION");
  return orderingError("UNAVAILABLE", table.status === "valid" ? table.code : undefined);
}
