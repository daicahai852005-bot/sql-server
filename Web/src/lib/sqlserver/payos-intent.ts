import "server-only";
import { rows } from "./db";
import type { SqlConnection } from "./catalog";

export async function readPayOsState(db: SqlConnection, id: string) {
  const [state] = await rows<{ pending: boolean; review: boolean }>(db, [
    "IF OBJECT_ID(N'dbo.payos_checkouts', N'U') IS NOT NULL",
    "SELECT CAST(CASE WHEN paid_payment_id IS NULL THEN 1 ELSE 0 END AS bit) pending,",
    "review_required review FROM dbo.payos_checkouts WHERE order_id=@id",
    "ELSE SELECT CAST(0 AS bit) pending, CAST(0 AS bit) review;",
  ].join(" "), { id });
  return state ?? { pending: false, review: false };
}
