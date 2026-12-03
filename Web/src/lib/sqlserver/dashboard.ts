
import "server-only";
import type { EmployeeRole } from "@/lib/auth/employee";
import { pool, rows } from "./db";
import { reportReaders } from "@/lib/accounting/model";
import { canReadOrderAmounts, inventoryReportReaders, orderReaders } from "./staff-access";
import { notArchived, operationalRows } from "./test-archive";

type FinancialTotals = { revenue: string; cash: string; cost: string; grossProfit: string };
type Trend = { day: string; revenue: string };
type Workload = { orderCount: string; pending: string; preparing: string; served: string; openSessions: string; activeTables: string; busyTables: string };
type Recent = { code: string; table: string | null; status: string; total: string; createdAt: string };
type LowStock = { name: string; available: string; unit: string };

const actualEntries = `
  SELECT e.kind,e.amount,CONVERT(date,SWITCHOFFSET(e.recognized_at,'+07:00')) day
  FROM dbo.accounting_events e LEFT JOIN dbo.invoice_adjustments a ON a.id=e.adjustment_id
  LEFT JOIN dbo.invoices i ON i.id=a.invoice_id
  WHERE e.kind IN (N'REVENUE',N'REVENUE_ADJUSTMENT',N'COGS')
    AND ${notArchived("orders", "COALESCE(e.order_id,i.order_id)")}
    AND NOT EXISTS (
      SELECT 1 FROM dbo.payments p WHERE p.order_id=COALESCE(e.order_id,i.order_id)
        AND p.kind=N'CHARGE' AND p.status=N'CONFIRMED' AND p.simulated=1
    )`;

export async function staffDashboard(role: EmployeeRole) {
  const financeAllowed = reportReaders.some(reader => reader === role);
  const inventoryAllowed = inventoryReportReaders.includes(role);
  const orderAllowed = orderReaders.includes(role);
  const connection = await pool();
  const [totals, trends, workload, recent, lowStock] = await Promise.all([
    financeAllowed ? rows<FinancialTotals>(connection, `
      WITH entries AS (` + actualEntries + `), sums AS (
        SELECT COALESCE(SUM(CASE WHEN kind=N'REVENUE' THEN amount END),0) revenue,
          COALESCE(SUM(CASE WHEN kind=N'REVENUE_ADJUSTMENT' THEN amount END),0) rebate,
          COALESCE(SUM(CASE WHEN kind=N'COGS' THEN amount END),0) cost FROM entries
      )
      SELECT CONVERT(varchar(24),revenue) revenue, CONVERT(varchar(24),cost) cost,
        CONVERT(varchar(24),revenue-rebate-cost) grossProfit,
        CONVERT(varchar(24),(SELECT COALESCE(SUM(CASE WHEN kind=N'CHARGE' THEN amount ELSE -amount END),0)
          FROM dbo.payments p WHERE p.status=N'CONFIRMED' AND p.simulated=0 AND p.kind IN (N'CHARGE',N'REFUND')
            AND ${notArchived("orders", "p.order_id")})) cash
      FROM sums`) : [],
    financeAllowed ? rows<Trend>(connection, `
      WITH entries AS (` + actualEntries + `), daily AS (
        SELECT day,SUM(CASE WHEN kind=N'REVENUE' THEN amount ELSE -amount END) revenue
        FROM entries WHERE kind IN (N'REVENUE',N'REVENUE_ADJUSTMENT')
        GROUP BY day
      ), dates AS (
        SELECT DATEADD(day,offsetDays,CONVERT(date,SWITCHOFFSET(SYSDATETIMEOFFSET(),'+07:00'))) day
        FROM (VALUES (-6),(-5),(-4),(-3),(-2),(-1),(0)) x(offsetDays)
      )
      SELECT CONVERT(varchar(10),d.day,23) day,CONVERT(varchar(24),COALESCE(a.revenue,0)) revenue
      FROM dates d LEFT JOIN daily a ON a.day=d.day ORDER BY d.day`) : [],
    orderAllowed ? rows<Workload>(connection, `
      WITH currentOrders AS (SELECT * FROM ${operationalRows("orders")} read_orders)
      SELECT CONVERT(varchar(24),(SELECT COUNT_BIG(*) FROM currentOrders)) orderCount,
        CONVERT(varchar(24),(SELECT COUNT_BIG(*) FROM currentOrders WHERE status IN (N'PENDING',N'ACCEPTED'))) pending,
        CONVERT(varchar(24),(SELECT COUNT_BIG(*) FROM currentOrders WHERE status IN (N'PREPARING',N'READY'))) preparing,
        CONVERT(varchar(24),(SELECT COUNT_BIG(*) FROM currentOrders WHERE status=N'SERVED')) served,
        CONVERT(varchar(24),(SELECT COUNT_BIG(*) FROM dbo.table_sessions s JOIN dbo.dining_tables t ON t.id=s.table_id
          WHERE s.closed_at IS NULL AND s.expires_at>SYSDATETIMEOFFSET() AND t.active=1)) openSessions,
        CONVERT(varchar(24),(SELECT COUNT_BIG(*) FROM dbo.dining_tables WHERE active=1)) activeTables,
        CONVERT(varchar(24),(SELECT COUNT_BIG(DISTINCT table_id) FROM currentOrders
          WHERE status IN (N'PENDING',N'ACCEPTED',N'PREPARING',N'READY',N'SERVED'))) busyTables`) : [],
    orderAllowed ? rows<Recent>(connection, `
      SELECT TOP(6) o.code,COALESCE(o.table_code_snapshot,t.code) [table],o.status,
        CONVERT(varchar(24),o.total) total,CONVERT(varchar(35),o.created_at,127) createdAt
      FROM ${operationalRows("orders")} o LEFT JOIN dbo.dining_tables t ON t.id=o.table_id
      ORDER BY o.created_at DESC,o.id DESC`) : [],
    inventoryAllowed ? rows<LowStock>(connection, `
      SELECT TOP(4) name,CONVERT(varchar(24),on_hand-reserved) available,unit
      FROM dbo.ingredients WHERE active=1 AND on_hand-reserved<=reorder_level
      ORDER BY on_hand-reserved, name`) : [],
  ]);

  return {
    finance: totals[0] ?? null, trends, workload: workload[0] ?? null, lowStock, inventoryAllowed,
    recent: canReadOrderAmounts(role) ? recent : recent.map(({ code, table, status, createdAt }) => ({ code, table, status, createdAt })),
  };
}
