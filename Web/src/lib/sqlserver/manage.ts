
import "server-only";
import { createHash } from "node:crypto";
import { isUuid } from "@/lib/ordering/model";
import type { StaffIdentity } from "./staff-auth";
import { rows, SqlRule, transaction } from "./db";
import { commitSqlPurchase, prepareSqlPurchase, saveSqlRecipe } from "./stock-write";

function field(input: Record<string, unknown>, key: string, max: number, required = true) {
  const value = input[key];
  if (typeof value !== "string" || value.length > max || (required && !value.trim())) throw new SqlRule("INVALID_INPUT");
  return value.trim();
}

function toggle(input: Record<string, unknown>, key: string) {
  if (typeof input[key] !== "boolean") throw new SqlRule("INVALID_INPUT");
  return input[key] as boolean;
}

function integer(input: Record<string, unknown>, key: string, zero = true) {
  const value = field(input, key, 16);
  if (!/^\d{1,16}$/.test(value) || (!zero && BigInt(value) === BigInt(0))) throw new SqlRule("INVALID_INPUT");
  return value;
}

function decimal(input: Record<string, unknown>, key: string) {
  const value = field(input, key, 23).replace(",", ".");
  if (!/^\d{1,12}(?:\.\d{1,6})?$/.test(value)) throw new SqlRule("INVALID_INPUT");
  return value;
}

function reference(input: Record<string, unknown>, key: string) {
  const value = field(input, key, 32).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9_-]*$/.test(value)) throw new SqlRule("INVALID_INPUT");
  return value;
}

const catalogKeys = ["categories", "menu", "options", "tables"];
const stockKeys = ["suppliers", "inventory", "stock-count", "purchase-draft", "purchase-post", "purchase-cancel", "recipes"];
const financeKeys = ["expense", "disbursement"];
const contains = (set: string[], role: string) => set.includes(role);

export async function writeSqlRecord(key: string, staff: StaffIdentity, input: Record<string, unknown>) {
  const permitted = catalogKeys.includes(key) ? contains(["ADMIN", "MANAGER"], staff.role) :
    stockKeys.includes(key) ? contains(["ADMIN", "MANAGER", "WAREHOUSE"], staff.role) :
    financeKeys.includes(key) ? contains(["ADMIN", "MANAGER", "ACCOUNTANT"], staff.role) : false;
  if (!permitted) throw new SqlRule("FORBIDDEN");
  if (!isUuid(input.requestKey)) throw new SqlRule("INVALID_INPUT");
  const requestKey = input.requestKey;
  const fingerprint = createHash("sha256").update(JSON.stringify(input)).digest("hex");

  return transaction(async (db) => {
    const [previous] = await rows<{ entity: string; staff: string; fingerprint: string }>(db, `
      SELECT entity,CONVERT(varchar(36),actor_id) staff,JSON_VALUE(metadata,'$.fingerprint') fingerprint
      FROM dbo.audit_logs WITH (UPDLOCK,HOLDLOCK) WHERE action=N'SQL_STAFF_WRITE' AND entity_id=@requestKey`, { requestKey });
    if (previous) {
      if (previous.entity !== key || previous.staff.toLowerCase() !== staff.id.toLowerCase() || previous.fingerprint !== fingerprint)
        throw new SqlRule("IDEMPOTENCY_CONFLICT");
      return { ok: true };
    }
    switch (key) {
      case "categories": {
        const name = field(input, "name", 100);
        const previous = field(input, "previous", 100, false);
        const active = toggle(input, "active");
        await rows(db, `
          IF @previous=N'' INSERT dbo.categories(name,active) VALUES (@name,@active);
          ELSE
          BEGIN
            UPDATE dbo.categories SET name=@name,active=@active,updated_at=SYSDATETIMEOFFSET() WHERE name=@previous;
            IF @@ROWCOUNT<>1 THROW 50005,'RECORD_NOT_FOUND',1;
          END`, { name, previous, active });
        break;
      }
      case "menu": {
        const previous = field(input, "previous", 100, false), previousCategory = field(input, "previousCategory", 100, false);
        const name = field(input, "name", 100), category = field(input, "category", 100);
        const price = integer(input, "price"), active = toggle(input, "active"), available = toggle(input, "available");
        const description = field(input, "description", 250, false);
        await rows(db, `
          DECLARE @categoryId uniqueidentifier=(SELECT id FROM dbo.categories WHERE name=@category);
          IF @categoryId IS NULL THROW 50005,'CATEGORY_NOT_FOUND',1;
          IF @previous=N''
            INSERT dbo.products(category_id,name,base_price,description,active,available)
              VALUES (@categoryId,@name,@price,@description,@active,@available);
          ELSE
          BEGIN
            UPDATE p SET category_id=@categoryId,name=@name,description=@description,base_price=@price,
              active=@active,available=@available,updated_at=SYSDATETIMEOFFSET()
            FROM dbo.products p JOIN dbo.categories c ON c.id=p.category_id
            WHERE p.name=@previous AND c.name=@previousCategory;
            IF @@ROWCOUNT<>1 THROW 50005,'RECORD_NOT_FOUND',1;
          END`, { previous, previousCategory, name, category, price, active, available, description });
        break;
      }
      case "options": {
        const kind = field(input, "kind", 16), previous = field(input, "previous", 100, false);
        const product = field(input, "product", 100, false), name = field(input, "name", 100);
        const price = integer(input, "price"), active = toggle(input, "active");
        if (kind === "size") {
          await rows(db, `
            DECLARE @id uniqueidentifier;
            IF (SELECT COUNT(*) FROM dbo.products WHERE name=@product)<>1 THROW 50005,'PRODUCT_NOT_FOUND',1;
            SELECT @id=id FROM dbo.products WHERE name=@product;
            IF @previous=N'' INSERT dbo.product_variants(product_id,name,price_delta,active) VALUES (@id,@name,@price,@active);
            ELSE
            BEGIN
              UPDATE dbo.product_variants SET name=@name,price_delta=@price,active=@active,updated_at=SYSDATETIMEOFFSET()
                WHERE product_id=@id AND name=@previous;
              IF @@ROWCOUNT<>1 THROW 50005,'RECORD_NOT_FOUND',1;
            END`, { product, name, price, active, previous });
        } else if (kind === "topping") {
          await rows(db, `
            DECLARE @topping uniqueidentifier=NEWID();
            IF @previous=N'' INSERT dbo.toppings(id,name,price,active) VALUES (@topping,@name,@price,@active);
            ELSE
            BEGIN
              SELECT @topping=id FROM dbo.toppings WHERE name=@previous;
              UPDATE dbo.toppings SET name=@name,price=@price,active=@active,updated_at=SYSDATETIMEOFFSET() WHERE id=@topping;
              IF @@ROWCOUNT<>1 THROW 50005,'RECORD_NOT_FOUND',1;
            END;
            IF @product<>N''
            BEGIN
              IF (SELECT COUNT(*) FROM dbo.products WHERE name=@product)<>1 THROW 50005,'PRODUCT_NOT_FOUND',1;
              INSERT dbo.product_toppings(product_id,topping_id)
                SELECT id,@topping FROM dbo.products p WHERE name=@product
                  AND NOT EXISTS(SELECT 1 FROM dbo.product_toppings WHERE product_id=p.id AND topping_id=@topping);
            END`, { product, name, price, active, previous });
        } else throw new SqlRule("INVALID_INPUT");
        break;
      }
      case "tables": {
        const code = reference(input, "code"), previous = field(input, "previous", 32, false);
        const active = toggle(input, "active");
        await rows(db, `
          IF @previous=N'' INSERT dbo.dining_tables(code,active) VALUES (@code,@active);
          ELSE
          BEGIN
            DECLARE @table uniqueidentifier=(SELECT id FROM dbo.dining_tables WITH (UPDLOCK,HOLDLOCK) WHERE code=@previous);
            IF @table IS NULL THROW 50005,'RECORD_NOT_FOUND',1;
            IF (@active=0 OR @code<>@previous) AND
              (EXISTS(SELECT 1 FROM dbo.table_sessions WHERE table_id=@table AND closed_at IS NULL AND expires_at>SYSDATETIMEOFFSET())
               OR EXISTS(SELECT 1 FROM dbo.orders WHERE table_id=@table AND status IN ('PENDING','ACCEPTED','PREPARING','READY','SERVED')))
              THROW 50005,'ACTIVE_ORDERS',1;
            UPDATE dbo.dining_tables SET code=@code,active=@active,updated_at=SYSDATETIMEOFFSET() WHERE id=@table;
          END`, { code, previous, active });
        break;
      }
      case "suppliers": {
        const code = reference(input, "code"), name = field(input, "name", 100), active = toggle(input, "active");
        const phone = field(input, "phone", 40, false), address = field(input, "address", 250, false);
        const editing = toggle(input, "editing");
        await rows(db, `
          IF @editing=0 INSERT dbo.suppliers(code,name,phone,address,active) VALUES (@code,@name,@phone,@address,@active);
          ELSE
          BEGIN
            UPDATE dbo.suppliers SET name=@name,phone=@phone,address=@address,active=@active,updated_at=SYSDATETIMEOFFSET() WHERE code=@code;
            IF @@ROWCOUNT<>1 THROW 50005,'RECORD_NOT_FOUND',1;
          END;`,
          { code, name, phone, address, active, editing });
        break;
      }
      case "inventory": {
        const code = reference(input, "code"), name = field(input, "name", 100), active = toggle(input, "active");
        const unit = field(input, "unit", 16), threshold = decimal(input, "threshold");
        const editing = toggle(input, "editing");
        if (!["g", "ml", "piece"].includes(unit)) throw new SqlRule("INVALID_INPUT");
        await rows(db, `
          DECLARE @id uniqueidentifier, @oldUnit nvarchar(20);
          SELECT @id=id,@oldUnit=unit FROM dbo.ingredients WITH (UPDLOCK,HOLDLOCK) WHERE code=@code;
          IF @editing=0 INSERT dbo.ingredients(code,name,unit,reorder_level,active) VALUES (@code,@name,@unit,@threshold,@active);
          ELSE
          BEGIN
            IF @id IS NULL THROW 50005,'RECORD_NOT_FOUND',1;
            IF @oldUnit<>@unit THROW 50005,'UNIT_CHANGED',1;
            IF @active=0 AND EXISTS(SELECT 1 FROM dbo.ingredients WHERE id=@id AND reserved>0)
              THROW 50005,'ACTIVE_ORDERS',1;
            UPDATE dbo.ingredients SET name=@name,reorder_level=@threshold,active=@active,updated_at=SYSDATETIMEOFFSET() WHERE id=@id;
          END`, { code, name, active, unit, threshold, editing });
        break;
      }
      case "stock-count": {
        const code = reference(input, "code"), quantity = decimal(input, "quantity"), reason = field(input, "reason", 250);
        await rows(db, `
          DECLARE @id uniqueidentifier,@old decimal(18,6),@held decimal(18,6),@cost decimal(24,8);
          DECLARE @new decimal(18,6)=CONVERT(decimal(18,6),@quantity);
          SELECT @id=id,@old=on_hand,@held=reserved,@cost=avg_cost FROM dbo.ingredients WITH (UPDLOCK,HOLDLOCK) WHERE code=@code AND active=1;
          IF @id IS NULL THROW 50005,'RECORD_NOT_FOUND',1;
          IF @new < @held THROW 50005,'STOCK_HELD',1;
          IF @new <> @old
          BEGIN
            INSERT dbo.stock_movements(ingredient_id,type,qty_signed,unit_cost_snapshot,event_key,actor_id,reason)
              VALUES (@id,N'ADJUSTMENT',@new-@old,@cost,N'sql-count:'+CONVERT(varchar(36),NEWID()),@actor,@reason);
            UPDATE dbo.ingredients SET on_hand=@new,updated_at=SYSDATETIMEOFFSET() WHERE id=@id;
          END`, { code, quantity, reason, actor: staff.id });
        break;
      }
      case "purchase-draft":
        await prepareSqlPurchase(db, staff, input);
        break;
      case "purchase-post":
      case "purchase-cancel":
        await commitSqlPurchase(db, staff, input, key === "purchase-post");
        break;
      case "recipes":
        await saveSqlRecipe(db, input);
        break;
      case "expense": {
        const category = field(input, "category", 100), description = field(input, "description", 250);
        const amount = integer(input, "amount", false);
        await rows(db, `
          DECLARE @id uniqueidentifier=NEWID(),@now datetimeoffset(6)=SYSDATETIMEOFFSET();
          INSERT dbo.expenses(id,category,amount,recognized_at,description,actor_id)
            VALUES (@id,@category,@amount,@now,@description,@actor);
          INSERT dbo.accounting_events(event_key,kind,amount,expense_id,recognized_at)
            VALUES (N'sql-expense:'+CONVERT(varchar(36),@id),N'OPERATING_EXPENSE',@amount,@id,@now);`,
          { category, description, amount, actor: staff.id });
        break;
      }
      case "disbursement": {
        const source = field(input, "source", 64), amount = integer(input, "amount", false);
        const type = field(input, "type", 30);
        if (type !== "supplier" && type !== "expense") throw new SqlRule("INVALID_INPUT");
        await rows(db, `
          DECLARE @receipt uniqueidentifier=NULL,@expense uniqueidentifier=NULL,@total bigint,@paid bigint,@category nvarchar(30);
          IF @type=N'supplier'
          BEGIN
            SELECT @receipt=id,@total=total FROM dbo.purchase_receipts WITH (UPDLOCK,HOLDLOCK)
              WHERE code=@source AND status=N'POSTED';
            SET @category=N'SUPPLIER_PAYMENT';
          END
          ELSE
          BEGIN
            SELECT @expense=id,@total=amount FROM dbo.expenses WITH (UPDLOCK,HOLDLOCK)
              WHERE id=TRY_CONVERT(uniqueidentifier,@source);
            SET @category=N'OPERATING_PAYMENT';
          END;
          IF @receipt IS NULL AND @expense IS NULL THROW 50005,'RECORD_NOT_FOUND',1;
          SELECT @paid=COALESCE(SUM(amount),0) FROM dbo.cash_vouchers WHERE receipt_id=@receipt OR expense_id=@expense;
          IF CONVERT(bigint,@amount)>@total-@paid THROW 50005,'REFUND_AMOUNT',1;
          INSERT dbo.cash_vouchers(code,direction,category,amount,receipt_id,expense_id,actor_id)
            VALUES (N'PC-'+CONVERT(varchar(36),NEWID()),N'OUT',@category,@amount,@receipt,@expense,@actor);`,
          { type, source, amount, actor: staff.id });
        break;
      }
      default: throw new SqlRule("SECTION_NOT_FOUND");
    }

    const metadata = JSON.stringify({ fingerprint });
    await rows(db, "INSERT dbo.audit_logs(actor_id,action,entity,entity_id,metadata) VALUES (@actor,N'SQL_STAFF_WRITE',@entity,@requestKey,@metadata)",
      { actor: staff.id, entity: key, requestKey, metadata });
    return { ok: true };
  });
}
