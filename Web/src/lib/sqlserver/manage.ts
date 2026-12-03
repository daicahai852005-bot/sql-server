
import "server-only";
import { createHash } from "node:crypto";
import { isUuid } from "@/lib/ordering/model";
import { isBusinessDate } from "@/lib/accounting/model";
import type { StaffIdentity } from "./staff-auth";
import { rows, SqlRule, transaction } from "./db";
import { sqlMenuPhoto } from "./menu-image";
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
    stockKeys.includes(key) ? (contains(["ADMIN", "WAREHOUSE"], staff.role) || (key === "recipes" && staff.role === "MANAGER")) :
    financeKeys.includes(key) ? contains(["ADMIN", "ACCOUNTANT"], staff.role) : false;
  if (!permitted) throw new SqlRule("FORBIDDEN");
  if (!isUuid(input.requestKey)) throw new SqlRule("INVALID_INPUT");
  const requestKey = input.requestKey;
  const fingerprint = createHash("sha256").update(JSON.stringify(input)).digest("hex");
  const photo = key === "menu" ? await sqlMenuPhoto(input) : { replace: false, image: null };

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
        if (active && available && BigInt(price) === BigInt(0)) throw new SqlRule("POSITIVE_MENU_PRICE_REQUIRED");
        const description = field(input, "description", 500, false);
        const id = input.productId ?? null, linked = input.toppings ?? null;
        if ((id !== null && !isUuid(id)) || (linked !== null &&
          (!Array.isArray(linked) || linked.length > 100 || linked.some(item => typeof item !== "string" || item.length > 100))))
          throw new SqlRule("INVALID_INPUT");
        await rows(db, `
          DECLARE @categoryId uniqueidentifier=(SELECT id FROM dbo.categories WHERE name=@category);
          IF @categoryId IS NULL THROW 50005,'CATEGORY_NOT_FOUND',1;
          DECLARE @product uniqueidentifier=@id;
          IF @previous=N'' AND @id IS NULL
          BEGIN
            SET @product=NEWID();
            INSERT dbo.products(id,category_id,name,base_price,description,active,available,image_url)
              VALUES (@product,@categoryId,@name,@price,@description,@active,@available,@image);
          END
          ELSE
          BEGIN
            IF @product IS NULL
              SELECT @product=p.id FROM dbo.products p JOIN dbo.categories c ON c.id=p.category_id
                WHERE p.name=@previous AND c.name=@previousCategory;
            UPDATE dbo.products SET category_id=@categoryId,name=@name,description=@description,base_price=@price,
              active=@active,available=@available,image_url=CASE WHEN @replace=1 THEN @image ELSE image_url END,
              updated_at=SYSDATETIMEOFFSET() WHERE id=@product;
            IF @@ROWCOUNT<>1 THROW 50005,'RECORD_NOT_FOUND',1;
          END;
          IF @linked IS NOT NULL
          BEGIN
            IF EXISTS(SELECT 1 FROM OPENJSON(@linked) j LEFT JOIN dbo.toppings t ON t.name=j.value WHERE t.id IS NULL)
              THROW 50005,'RECORD_NOT_FOUND',1;
            DELETE FROM dbo.product_toppings WHERE product_id=@product;
            INSERT dbo.product_toppings(product_id,topping_id)
              SELECT DISTINCT @product,t.id FROM OPENJSON(@linked) j JOIN dbo.toppings t ON t.name=j.value;
          END;`, { id, previous, previousCategory, name, category, price, active, available, description,
          linked: linked === null ? null : JSON.stringify(linked), ...photo });
        break;
      }
      case "options": {
        const kind = field(input, "kind", 16), previous = field(input, "previous", 100, false);
        const product = field(input, "product", 100, false), name = field(input, "name", 100);
        const price = integer(input, "price"), active = toggle(input, "active");
        if (kind === "size") {
          const productId = input.productId ?? null;
          if (productId !== null && !isUuid(productId)) throw new SqlRule("INVALID_INPUT");
          await rows(db, `
            DECLARE @id uniqueidentifier=@productId;
            IF @productId IS NULL
            BEGIN
              IF (SELECT COUNT(*) FROM dbo.products WHERE name=@product)<>1 THROW 50005,'PRODUCT_NOT_FOUND',1;
              SELECT @id=id FROM dbo.products WHERE name=@product;
            END;
            IF NOT EXISTS (SELECT 1 FROM dbo.products WHERE id=@id) THROW 50005,'PRODUCT_NOT_FOUND',1;
            IF @previous=N'' INSERT dbo.product_variants(product_id,name,price_delta,active) VALUES (@id,@name,@price,@active);
            ELSE
            BEGIN
              UPDATE dbo.product_variants SET name=@name,price_delta=@price,active=@active,updated_at=SYSDATETIMEOFFSET()
                WHERE product_id=@id AND name=@previous;
              IF @@ROWCOUNT<>1 THROW 50005,'RECORD_NOT_FOUND',1;
            END`, { product, productId, name, price, active, previous });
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
            IF (@active=0 OR @code<>@previous) AND EXISTS(
                SELECT 1 FROM dbo.orders WHERE table_id=@table AND status IN ('PENDING','ACCEPTED','PREPARING','READY','SERVED'))
              THROW 50005,'ACTIVE_ORDERS',1;
            IF @active=0 UPDATE dbo.table_sessions SET closed_at=SYSDATETIMEOFFSET() WHERE table_id=@table AND closed_at IS NULL;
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
        const correction = input.correction ?? null;
        const expected = input.expected === undefined ? null : decimal(input, "expected");
        if (correction !== null && !isUuid(correction)) throw new SqlRule("INVALID_INPUT");
        await rows(db, `
          DECLARE @id uniqueidentifier,@old decimal(18,6),@held decimal(18,6),@cost decimal(24,8);
          DECLARE @new decimal(18,6)=CONVERT(decimal(18,6),@quantity);
          SELECT @id=id,@old=on_hand,@held=reserved,@cost=avg_cost FROM dbo.ingredients WITH (UPDLOCK,HOLDLOCK) WHERE code=@code AND active=1;
          IF @id IS NULL THROW 50005,'RECORD_NOT_FOUND',1;
          IF @expected IS NOT NULL AND @old<>CONVERT(decimal(18,6),@expected) THROW 50005,'STOCK_CHANGED',1;
          IF @new < @held THROW 50005,'STOCK_HELD',1;
          IF @correction IS NOT NULL AND NOT EXISTS(
            SELECT 1 FROM dbo.stock_movements WHERE id=@correction AND ingredient_id=@id AND type=N'ADJUSTMENT')
            THROW 50005,'RECORD_NOT_FOUND',1;
          IF @new <> @old
          BEGIN
            INSERT dbo.stock_movements(ingredient_id,type,qty_signed,unit_cost_snapshot,event_key,actor_id,reason)
              VALUES (@id,N'ADJUSTMENT',@new-@old,@cost,
                CASE WHEN @correction IS NULL THEN N'sql-count:' ELSE N'sql-correction:'+@correction+N':' END+@requestKey,@actor,@reason);
            UPDATE dbo.ingredients SET on_hand=@new,updated_at=SYSDATETIMEOFFSET() WHERE id=@id;
          END`, { code, quantity, reason, correction, expected, requestKey, actor: staff.id });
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
        const businessDate = input.date ?? null;
        if (businessDate !== null && !isBusinessDate(businessDate)) throw new SqlRule("INVALID_INPUT");
        await rows(db, `
          DECLARE @id uniqueidentifier=NEWID(),@now datetimeoffset(6)=SYSDATETIMEOFFSET();
          IF @day IS NOT NULL SET @now=TODATETIMEOFFSET(CONVERT(datetime2,@day),'+07:00');
          INSERT dbo.expenses(id,category,amount,recognized_at,description,actor_id)
            VALUES (@id,@category,@amount,@now,@description,@actor);
          INSERT dbo.accounting_events(event_key,kind,amount,expense_id,recognized_at)
            VALUES (N'sql-expense:'+CONVERT(varchar(36),@id),N'OPERATING_EXPENSE',@amount,@id,@now);`,
          { category, description, amount, day: businessDate, actor: staff.id });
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
