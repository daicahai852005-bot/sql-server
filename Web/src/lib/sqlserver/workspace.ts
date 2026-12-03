
import "server-only";
import { isUuid } from "@/lib/ordering/model";
import type { EmployeeRole } from "@/lib/auth/employee";
import { pool, rows, SqlRule } from "./db";
import { invoiceReaders } from "@/lib/accounting/model";
import { orderSupervisors, stockReaders } from "./staff-access";
import { readSqlOrder } from "./orders";

export async function staffWorkspace(kind: string, reference: string, role: EmployeeRole, params: URLSearchParams) {
  const catalog = orderSupervisors.includes(role);
  const stock = stockReaders.includes(role);
  const db = await pool();

  if (kind === "product") {
    if (!catalog) throw new SqlRule("FORBIDDEN");
    if (!isUuid(reference)) throw new SqlRule("INVALID_INPUT");
    const [product] = await rows(db, `
      SELECT p.name, description,
        CASE WHEN p.image_url LIKE N'data:image/webp;base64,%' THEN NULL ELSE p.image_url END image,
        CAST(CASE WHEN p.image_url LIKE N'data:image/webp;base64,%' THEN 1 ELSE 0 END AS bit) uploaded
      FROM dbo.products p WHERE p.id=@id`, { id: reference });
    if (!product) throw new SqlRule("RECORD_NOT_FOUND");
    const linked = await rows<{ name: string }>(db, `
      SELECT t.name FROM dbo.product_toppings l JOIN dbo.toppings t ON t.id=l.topping_id
      WHERE l.product_id=@id ORDER BY t.name`, { id: reference });
    return { ...product, toppings: linked.map(row => row.name) };
  }

  if (kind === "recipe") {
    if (!catalog) throw new SqlRule("FORBIDDEN");
    const variant = params.get("variant") || null, topping = params.get("kind") === "topping";
    if (!isUuid(reference) || (variant !== null && !isUuid(variant))) throw new SqlRule("INVALID_INPUT");
    const [recipe] = topping ? [] : await rows<{ id: string; version: string }>(db, `
      SELECT CONVERT(varchar(36),id) id,CONVERT(varchar(12),version) version FROM dbo.recipes
      WHERE active=1 AND product_id=@id AND (variant_id=@variant OR (variant_id IS NULL AND @variant IS NULL))`,
    { id: reference, variant });
    const items = await rows(db, topping ? `
      SELECT i.code,CONVERT(varchar(24),x.quantity) quantity FROM dbo.topping_recipe_items x
      JOIN dbo.ingredients i ON i.id=x.ingredient_id WHERE x.topping_id=@id ORDER BY i.code` : `
      SELECT i.code,CONVERT(varchar(24),x.quantity) quantity FROM dbo.recipe_items x
      JOIN dbo.ingredients i ON i.id=x.ingredient_id WHERE x.recipe_id=@id ORDER BY i.code`, { id: topping ? reference : recipe?.id ?? null });
    return { version: recipe?.version ?? "0", items };
  }

  if (kind === "purchase") {
    if (!stock) throw new SqlRule("FORBIDDEN");
    if (!/^[A-Z0-9][A-Z0-9_-]{0,31}$/i.test(reference)) throw new SqlRule("INVALID_INPUT");
    const [receipt] = await rows<{ id: string }>(db, `
      SELECT CONVERT(varchar(36),r.id) id,r.code,r.status,s.code supplierCode,COALESCE(r.supplier_name_snapshot,s.name) supplier,
        CONVERT(varchar(24),r.total) total,CONVERT(varchar(12),r.draft_revision) revision,
        CONVERT(varchar(35),r.posted_at,127) postedAt,author.full_name createdBy,editor.full_name postedBy
      FROM dbo.purchase_receipts r JOIN dbo.suppliers s ON s.id=r.supplier_id
      LEFT JOIN dbo.profiles author ON author.id=r.actor_id LEFT JOIN dbo.profiles editor ON editor.id=r.posted_by
      WHERE r.code=@code`, { code: reference });
    if (!receipt) throw new SqlRule("RECORD_NOT_FOUND");
    const items = await rows(db, `
      SELECT i.code,COALESCE(x.ingredient_name_snapshot,i.name) name,i.unit,CONVERT(varchar(24),x.qty) quantity,
        CONVERT(varchar(34),x.unit_cost) cost,CONVERT(varchar(24),x.line_total) total
      FROM dbo.purchase_items x JOIN dbo.ingredients i ON i.id=x.ingredient_id WHERE x.receipt_id=@id ORDER BY i.name`, { id: receipt.id });
    return { ...receipt, items };
  }

  if (kind === "invoice") {
    if (!invoiceReaders.some(reader => reader === role)) throw new SqlRule("FORBIDDEN");
    if (!reference || reference.length > 160) throw new SqlRule("INVALID_INPUT");
    const [found] = await rows<{ orderId: string; id: string }>(db, `
      SELECT CONVERT(varchar(36),id) id,CONVERT(varchar(36),order_id) orderId FROM dbo.invoices WHERE code=@code`, { code: reference });
    if (!found) throw new SqlRule("RECORD_NOT_FOUND");
    const [order, adjustments] = await Promise.all([
      readSqlOrder(db, found.orderId),
      rows(db, `
        SELECT COALESCE(v.code,'DC-'+CONVERT(varchar(36),a.id)) code,CONVERT(varchar(24),a.amount) amount,a.reason,
          CONVERT(varchar(35),a.created_at,127) at,v.code voucher
        FROM dbo.invoice_adjustments a LEFT JOIN dbo.cash_vouchers v ON v.payment_id=a.payment_id
        WHERE a.invoice_id=@id ORDER BY a.created_at`, { id: found.id }),
    ]);
    return { order, adjustments };
  }

  throw new SqlRule("SECTION_NOT_FOUND");
}
