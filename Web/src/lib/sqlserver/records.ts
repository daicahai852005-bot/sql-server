
import "server-only";
import type { EmployeeRole } from "@/lib/auth/employee";
import { accountingOperators, invoiceReaders, reportReaders } from "@/lib/accounting/model";
import { inventoryReportReaders, orderSupervisors, stockReaders } from "./staff-access";
import { pool, rows, SqlRule } from "./db";
import { notArchived, operationalRows } from "./test-archive";

type ReadPage = { columns: string[]; sql: string; roles: readonly EmployeeRole[] };

const pages: Record<string, ReadPage> = {
  dashboard: {
    roles: orderSupervisors,
    columns: ["Chỉ số", "Giá trị"],
    sql: `SELECT TOP(10) x.label,CONVERT(varchar(24),x.value) FROM (VALUES
      (1,N'Đơn đang xử lý',(SELECT COUNT_BIG(*) FROM dbo.orders WHERE status IN ('PENDING','ACCEPTED','PREPARING','READY','SERVED'))),
      (2,N'Đơn hoàn thành',(SELECT COUNT_BIG(*) FROM ${operationalRows("orders")} o WHERE status='COMPLETED')),
      (3,N'Phiên QR đang mở',(SELECT COUNT_BIG(*) FROM dbo.table_sessions WHERE closed_at IS NULL AND expires_at>SYSDATETIMEOFFSET())),
      (4,N'Nguyên liệu chạm ngưỡng',(SELECT COUNT_BIG(*) FROM dbo.ingredients WHERE active=1 AND on_hand-reserved<=reorder_level))
      ) x(position,label,value) ORDER BY x.position`,
  },
  reconciliation: {
    roles: inventoryReportReaders,
    columns: ["Mã", "Nguyên liệu", "Theo sổ", "Tồn thực tế", "Theo đơn", "Đang giữ", "Đối chiếu"],
    sql: `SELECT TOP(300) i.code,i.name,CONVERT(varchar(24),m.qty),CONVERT(varchar(24),i.on_hand),
      CONVERT(varchar(24),r.qty),CONVERT(varchar(24),i.reserved),
      CASE WHEN i.on_hand=m.qty AND i.reserved=r.qty THEN N'Khớp' ELSE N'Chênh lệch' END
      FROM ${operationalRows("ingredients")} i
      CROSS APPLY (SELECT COALESCE(SUM(qty_signed),0) qty FROM dbo.stock_movements WHERE ingredient_id=i.id) m
      CROSS APPLY (SELECT COALESCE(SUM(qty),0) qty FROM dbo.reservations WHERE ingredient_id=i.id AND status='HELD') r
      ORDER BY i.name`,
  },
  categories: {
    roles: orderSupervisors, columns: ["Tên danh mục", "Trạng thái"],
    sql: "SELECT TOP(200) name,CASE WHEN active=1 THEN N'Hoạt động' ELSE N'Ngừng' END FROM dbo.categories ORDER BY name",
  },
  menu: {
    roles: orderSupervisors,
    columns: ["Danh mục", "Đồ uống", "Giá bán (₫)", "Trạng thái", "Mô tả", "Mã nội bộ"],
    sql: `SELECT TOP(200) c.name,p.name,CONVERT(varchar(24),p.base_price),
      CASE WHEN p.active=0 THEN N'Ngừng' WHEN p.available=0 THEN N'Tạm hết' ELSE N'Đang phục vụ' END,p.description,CONVERT(varchar(36),p.id)
      FROM dbo.products p JOIN dbo.categories c ON c.id=p.category_id ORDER BY c.name,p.name`,
  },
  options: {
    roles: orderSupervisors,
    columns: ["Loại", "Món", "Tên", "Phụ thu (₫)", "Trạng thái", "Mã đồ uống"],
    sql: `SELECT TOP(500) result.kind,result.product,result.name,result.price,result.status,result.productId
      FROM (
        SELECT N'Kích cỡ' kind,p.name product,v.name,CONVERT(varchar(24),v.price_delta) price,
          CASE WHEN v.active=1 THEN N'Hoạt động' ELSE N'Ngừng' END status,CONVERT(varchar(36),p.id) productId
        FROM dbo.product_variants v JOIN dbo.products p ON p.id=v.product_id
        UNION ALL
        SELECT N'Topping',COALESCE(p.name,N'—'),t.name,CONVERT(varchar(24),t.price),
          CASE WHEN t.active=1 THEN N'Hoạt động' ELSE N'Ngừng' END,CONVERT(varchar(36),p.id)
        FROM dbo.toppings t LEFT JOIN dbo.product_toppings l ON l.topping_id=t.id LEFT JOIN dbo.products p ON p.id=l.product_id
      ) result ORDER BY result.kind,result.product,result.name`,
  },
  recipes: {
    roles: orderSupervisors,
    columns: ["Món", "Kích cỡ", "Phiên bản", "Nguyên liệu", "Định lượng", "Đơn vị"],
    sql: `SELECT TOP(300) p.name,COALESCE(v.name,N'Mặc định'),CONVERT(varchar(12),r.version),
      i.name,CONVERT(varchar(24),ri.quantity),i.unit
      FROM dbo.recipe_items ri JOIN dbo.recipes r ON r.id=ri.recipe_id
      JOIN dbo.products p ON p.id=r.product_id JOIN dbo.ingredients i ON i.id=ri.ingredient_id
      LEFT JOIN dbo.product_variants v ON v.id=r.variant_id
      WHERE r.active=1 ORDER BY p.name,v.name,i.name`,
  },
  "recipes-ui": {
    roles: orderSupervisors,
    columns: ["Tên", "Phân loại", "Định lượng", "Mã nội bộ", "Mã kích cỡ", "Loại"],
    sql: `SELECT TOP(400) a.name,a.variant+CASE WHEN a.version IS NULL THEN N'' ELSE N' · v'+CONVERT(nvarchar(12),a.version) END,
      COALESCE(x.quantities,N'Chưa có định lượng'),CONVERT(varchar(36),a.target),CONVERT(varchar(36),a.size),a.kind
      FROM (
        SELECT p.name,N'Cỡ mặc định' variant,p.id target,CAST(NULL AS uniqueidentifier) size,N'product' kind,r.id recipe,r.version
        FROM dbo.products p LEFT JOIN dbo.recipes r ON r.product_id=p.id AND r.variant_id IS NULL AND r.active=1
        UNION ALL
        SELECT p.name,v.name,p.id,v.id,N'product',r.id,r.version FROM dbo.product_variants v JOIN dbo.products p ON p.id=v.product_id
        LEFT JOIN dbo.recipes r ON r.product_id=p.id AND r.variant_id=v.id AND r.active=1
        UNION ALL
        SELECT t.name,N'Topping',t.id,NULL,N'topping',NULL,NULL FROM dbo.toppings t
      ) a OUTER APPLY (
        SELECT STRING_AGG(CONVERT(nvarchar(max),i.name+N' · '+CONVERT(varchar(24),z.quantity)+N' '+i.unit),N'; ') quantities
        FROM (
          SELECT ingredient_id,quantity FROM dbo.recipe_items WHERE recipe_id=a.recipe
          UNION ALL SELECT ingredient_id,quantity FROM dbo.topping_recipe_items WHERE a.kind=N'topping' AND topping_id=a.target
        ) z JOIN dbo.ingredients i ON i.id=z.ingredient_id
      ) x ORDER BY a.name,a.kind,a.variant`,
  },
  "inventory-report-ui": {
    roles: inventoryReportReaders,
    columns: ["Mã","Nguyên liệu","Đơn vị","Nhập","Xuất ròng","Điều chỉnh","Tồn theo sổ","Tồn thực tế","Đang giữ","Theo đơn","Khả dụng","Giá trị tồn","Đối chiếu"],
    sql: `SELECT TOP(400) i.code,i.name,i.unit,CONVERT(varchar(26),m.received),CONVERT(varchar(26),m.issued),
      CONVERT(varchar(26),m.adjusted),CONVERT(varchar(26),m.ledger),CONVERT(varchar(26),i.on_hand),
      CONVERT(varchar(26),i.reserved),CONVERT(varchar(26),r.qty),CONVERT(varchar(26),i.on_hand-i.reserved),
      CONVERT(varchar(32),CONVERT(bigint,ROUND(i.on_hand*i.avg_cost,0))),
      CASE WHEN i.on_hand=m.ledger AND i.reserved=r.qty THEN N'Khớp' ELSE N'Chênh lệch' END
      FROM ${operationalRows("ingredients")} i
      CROSS APPLY (SELECT COALESCE(SUM(CASE WHEN type=N'IN' THEN qty_signed END),0) received,
        COALESCE(SUM(CASE WHEN type IN (N'OUT',N'RETURN') THEN -qty_signed END),0) issued,
        COALESCE(SUM(CASE WHEN type=N'ADJUSTMENT' THEN qty_signed END),0) adjusted,
        COALESCE(SUM(qty_signed),0) ledger FROM dbo.stock_movements WHERE ingredient_id=i.id) m
      CROSS APPLY (SELECT COALESCE(SUM(qty),0) qty FROM dbo.reservations WHERE ingredient_id=i.id AND status=N'HELD') r
      ORDER BY i.name,i.code`,
  },
  inventory: {
    roles: stockReaders,
    columns: ["Mã", "Nguyên liệu", "Đơn vị", "Tồn thực tế", "Đang giữ", "Khả dụng", "Bình quân (₫)", "Ngưỡng", "Trạng thái"],
    sql: `SELECT TOP(300) code,name,unit,CONVERT(varchar(24),on_hand),CONVERT(varchar(24),reserved),
      CONVERT(varchar(24),on_hand-reserved),CONVERT(varchar(24),avg_cost),CONVERT(varchar(24),reorder_level),
      CASE WHEN active=1 THEN N'Hoạt động' ELSE N'Ngừng' END FROM ${operationalRows("ingredients")} i ORDER BY name`,
  },
  suppliers: {
    roles: stockReaders,
    columns: ["Mã", "Nhà cung cấp", "Điện thoại", "Địa chỉ", "Trạng thái"],
    sql: `SELECT TOP(300) code,name,phone,address,CASE WHEN active=1 THEN N'Hoạt động' ELSE N'Ngừng' END
      FROM ${operationalRows("suppliers")} s ORDER BY name`,
  },
  purchases: {
    roles: stockReaders,
    columns: ["Mã phiếu", "Nhà cung cấp", "Trạng thái", "Tổng tiền (₫)", "Thời điểm ghi sổ"],
    sql: `SELECT TOP(300) r.code,COALESCE(r.supplier_name_snapshot,s.name),r.status,CONVERT(varchar(24),r.total),
      CONVERT(varchar(35),r.posted_at,127) FROM ${operationalRows("purchase_receipts")} r JOIN dbo.suppliers s ON s.id=r.supplier_id
      ORDER BY r.created_at DESC,r.code`,
  },
  movements: {
    roles: stockReaders,
    columns: ["Nguồn", "Nguyên liệu", "Loại", "Lượng", "Đơn giá (₫)", "Thành tiền (₫)", "Thời điểm",
      "Đơn vị", "Lý do", "Người ghi", "Mã phiếu nhập", "Mã biến động", "Mã nguyên liệu"],
    sql: `SELECT TOP(300) COALESCE(o.code,r.code,m.event_key),i.name,m.type,CONVERT(varchar(24),m.qty_signed),
      CONVERT(varchar(24),m.unit_cost_snapshot),CONVERT(varchar(24),m.value),CONVERT(varchar(35),m.posted_at,127),
      i.unit,m.reason,p.full_name,r.code,CONVERT(varchar(36),m.id),i.code
      FROM dbo.stock_movements m JOIN dbo.ingredients i ON i.id=m.ingredient_id
      LEFT JOIN dbo.orders o ON o.id=m.order_id LEFT JOIN dbo.purchase_receipts r ON r.id=m.receipt_id
      LEFT JOIN dbo.profiles p ON p.id=m.actor_id
      WHERE ${notArchived("ingredients", "m.ingredient_id")} AND ${notArchived("orders", "m.order_id")}
        AND ${notArchived("purchase_receipts", "m.receipt_id")}
      ORDER BY m.posted_at DESC,m.id`,
  },
  invoices: {
    roles: invoiceReaders,
    columns: ["Mã hóa đơn", "Mã đơn", "Tổng tiền (₫)", "Giảm trừ (₫)", "Thời điểm"],
    sql: `SELECT TOP(300) f.code,o.code,CONVERT(varchar(24),f.total),
      CONVERT(varchar(24),COALESCE((SELECT SUM(a.amount) FROM dbo.invoice_adjustments a WHERE a.invoice_id=f.id),0)),
      CONVERT(varchar(35),f.issued_at,127) FROM dbo.invoices f JOIN ${operationalRows("orders")} o ON o.id=f.order_id
      ORDER BY f.issued_at DESC,f.id`,
  },
  vouchers: {
    roles: accountingOperators,
    columns: ["Mã phiếu", "Thu/Chi", "Loại", "Nguồn", "Số tiền (₫)", "Thời điểm"],
    sql: `SELECT TOP(300) v.code,CASE WHEN v.direction='IN' THEN N'Thu' ELSE N'Chi' END,v.category,
      COALESCE(o.code,r.code,e.category,N'—'),CONVERT(varchar(24),v.amount),CONVERT(varchar(35),v.posted_at,127)
      FROM dbo.cash_vouchers v LEFT JOIN dbo.payments p ON p.id=v.payment_id LEFT JOIN dbo.orders o ON o.id=p.order_id
      LEFT JOIN dbo.purchase_receipts r ON r.id=v.receipt_id LEFT JOIN dbo.expenses e ON e.id=v.expense_id
      WHERE ${notArchived("orders", "p.order_id")} AND ${notArchived("purchase_receipts", "v.receipt_id")}
        AND ${notArchived("expenses", "v.expense_id")}
      ORDER BY v.posted_at DESC,v.id`,
  },
  expenses: {
    roles: accountingOperators,
    columns: ["Mã chi phí", "Nhóm", "Diễn giải", "Số tiền (₫)", "Ngày ghi nhận"],
    sql: `SELECT TOP(300) CONVERT(varchar(36),id),category,description,CONVERT(varchar(24),amount),CONVERT(varchar(35),recognized_at,127)
      FROM ${operationalRows("expenses")} e ORDER BY recognized_at DESC,e.id`,
  },
  accounting: {
    roles: reportReaders,
    columns: ["Ngày Việt Nam", "Phạm vi", "Doanh thu (₫)", "Giảm trừ (₫)", "Giá vốn (₫)", "Hao tổn (₫)", "Chi phí (₫)", "Lãi sau chi phí (₫)"],
    sql: `WITH entries AS (
      SELECT CONVERT(date,SWITCHOFFSET(x.recognized_at,'+07:00')) day,
        CASE WHEN EXISTS (SELECT 1 FROM dbo.payments p WHERE p.order_id=COALESCE(x.order_id,f.order_id)
          AND p.status=N'CONFIRMED' AND p.kind=N'CHARGE' AND p.simulated=1)
          THEN N'Mô phỏng' ELSE N'Thực tế' END mode,
        x.kind,x.amount
      FROM dbo.accounting_events x LEFT JOIN dbo.invoice_adjustments a ON a.id=x.adjustment_id
      LEFT JOIN dbo.invoices f ON f.id=a.invoice_id
      WHERE ${notArchived("orders", "COALESCE(x.order_id,f.order_id)")} AND ${notArchived("expenses", "x.expense_id")}
    ), stats AS (
      SELECT day,mode,SUM(CASE WHEN kind='REVENUE' THEN amount ELSE 0 END) revenue,
        SUM(CASE WHEN kind='REVENUE_ADJUSTMENT' THEN amount ELSE 0 END) rebate,
        SUM(CASE WHEN kind='COGS' THEN amount ELSE 0 END) cogs,
        SUM(CASE WHEN kind IN ('WASTE','WASTAGE','WASTE_REVERSAL') THEN amount ELSE 0 END) waste,
        SUM(CASE WHEN kind='OPERATING_EXPENSE' THEN amount ELSE 0 END) expense
      FROM entries GROUP BY day,mode
    )
    SELECT TOP(300) CONVERT(varchar(10),day,23) c0,mode c1,CONVERT(varchar(24),revenue) c2,CONVERT(varchar(24),rebate) c3,
      CONVERT(varchar(24),cogs) c4,CONVERT(varchar(24),waste) c5,CONVERT(varchar(24),expense) c6,
      CONVERT(varchar(24),revenue-rebate-cogs-waste-expense) c7 FROM stats ORDER BY day DESC,mode`,
  },
  employees: {
    roles: ["ADMIN"],
    columns: ["Họ và tên", "Vai trò", "Trạng thái"],
    sql: `SELECT TOP(100) full_name,role,CASE WHEN active=1 THEN N'Hoạt động' ELSE N'Đã khóa' END FROM dbo.profiles ORDER BY full_name`,
  },
};

export function staffReadableRecords(role: EmployeeRole) {
  return Object.entries(pages).filter(([, page]) => page.roles.includes(role))
    .map(([key]) => "records/" + key);
}

export async function sqlReadPage(key: string, role: EmployeeRole) {
  const page = Object.hasOwn(pages, key) ? pages[key] : null;
  if (!page) throw new SqlRule("SECTION_NOT_FOUND");
  if (!page.roles.includes(role)) throw new SqlRule("FORBIDDEN");

  // Use a separate ordinal alias for repeated names such as invoice and order code.
  const columnNames = page.columns.map((_, index) => "c" + index);
  const statement = "WITH listing (" + columnNames.join(",") + ") AS (" + page.sql + ") SELECT * FROM listing";
  // Accounting has its own CTE and a fully named projection.
  const result = page.sql.startsWith("WITH") ? await rows<Record<string, unknown>>(await pool(), page.sql) :
    await rows<Record<string, unknown>>(await pool(), statement);
  return { columns: page.columns, values: result.map((row) => columnNames.map((name) => String(row[name] ?? "—"))) };
}
