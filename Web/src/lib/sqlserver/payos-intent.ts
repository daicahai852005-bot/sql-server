import "server-only";
import { pool, rows } from "./db";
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

export async function resolvePayOsReturnOrder(sessionHash: string, orderCode: string, linkId: string) {
  const [order] = await rows<{ id: string }>(await pool(), [
    "SELECT CONVERT(varchar(36),o.id) id FROM dbo.payos_checkouts p",
    "JOIN dbo.orders o ON o.id=p.order_id JOIN dbo.table_sessions s ON s.id=o.session_id",
    "JOIN dbo.dining_tables t ON t.id=s.table_id",
    "WHERE p.order_code=TRY_CONVERT(bigint,@orderCode) AND p.link_id=@linkId",
    "AND o.source=N'QR' AND s.token_hash=@sessionHash AND s.closed_at IS NULL",
    "AND s.expires_at>SYSDATETIMEOFFSET() AND t.active=1;",
  ].join(" "), { sessionHash, orderCode, linkId });
  return order?.id ?? null;
}
