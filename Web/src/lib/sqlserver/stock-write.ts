
import "server-only";
import type { SqlConnection } from "./catalog";
import { rows, SqlRule } from "./db";
import type { StaffIdentity } from "./staff-auth";
import { isUuid } from "@/lib/ordering/model";

function codeValue(value: unknown) {
  if (typeof value !== "string" || !/^[A-Z0-9][A-Z0-9_-]{0,31}$/i.test(value)) throw new SqlRule("INVALID_INPUT");
  return value.toUpperCase();
}
function number(value: unknown, positive: boolean, precision: number) {
  if (typeof value !== "string") throw new SqlRule("INVALID_INPUT");
  const normalized = value.replace(",", ".");
  const pattern = new RegExp("^\\d{1,10}(?:\\.\\d{1," + precision + "})?$");
  if (!pattern.test(normalized) || (positive && !/[1-9]/.test(normalized))) throw new SqlRule("INVALID_INPUT");
  return normalized;
}
function lineObjects(raw: unknown) {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > 50) throw new SqlRule("INVALID_INPUT");
  return raw.map((source: unknown) => {
    if (!source || typeof source !== "object" || Array.isArray(source)) throw new SqlRule("INVALID_INPUT");
    return source as Record<string, unknown>;
  });
}

export async function prepareSqlPurchase(db: SqlConnection, staff: StaffIdentity, input: Record<string, unknown>) {
  const code = codeValue(input.code), supplier = codeValue(input.supplier);
  const revision = purchaseRevision(input);
  const lines = lineObjects(input.lines).map((source) => {
    if (typeof source.unit !== "string" || !["g", "kg", "ml", "lít", "piece"].includes(source.unit))
      throw new SqlRule("INVALID_INPUT");
    return { ingredient: codeValue(source.ingredient), unit: source.unit,
      quantity: number(source.quantity, true, 6), cost: number(source.cost, false, 8) };
  });
  if (new Set(lines.map((line) => line.ingredient)).size !== lines.length) throw new SqlRule("INVALID_INPUT");

  await rows(db, `
    DECLARE @supplierId uniqueidentifier=(SELECT id FROM dbo.suppliers WHERE code=@supplier AND active=1);
    IF @supplierId IS NULL THROW 50005,'RECORD_NOT_FOUND',1;
    DECLARE @receipt uniqueidentifier=NEWID();
    IF @revision IS NULL
      INSERT dbo.purchase_receipts(id,code,supplier_id,status,total,actor_id,draft_revision)
        VALUES (@receipt,@code,@supplierId,N'DRAFT',0,@actor,1);
    ELSE
    BEGIN
      SET @receipt=(SELECT id FROM dbo.purchase_receipts WITH (UPDLOCK,HOLDLOCK)
        WHERE code=@code AND status=N'DRAFT' AND draft_revision=@revision);
      IF @receipt IS NULL THROW 50005,'PURCHASE_CHANGED',1;
      UPDATE dbo.purchase_receipts SET supplier_id=@supplierId,draft_revision=draft_revision+1,
        updated_at=SYSDATETIMEOFFSET() WHERE id=@receipt;
      DELETE FROM dbo.purchase_items WHERE receipt_id=@receipt;
    END;
    INSERT dbo.purchase_items(receipt_id,ingredient_id,qty,unit_cost,ingredient_name_snapshot)
      SELECT @receipt,i.id,
        CASE WHEN x.unit=i.unit THEN x.qty ELSE x.qty * 1000 END,
        CASE WHEN x.unit=i.unit THEN x.cost ELSE x.cost / 1000 END,i.name
      FROM OPENJSON(@lines) WITH(ingredient nvarchar(32) '$.ingredient',unit nvarchar(10) '$.unit',
        qty decimal(18,6) '$.quantity',cost decimal(24,8) '$.cost') x JOIN dbo.ingredients i ON i.code=x.ingredient
      WHERE i.active=1 AND (x.unit=i.unit OR (x.unit=N'kg' AND i.unit=N'g') OR (x.unit=N'lít' AND i.unit=N'ml'));
    IF @@ROWCOUNT<>(SELECT COUNT(*) FROM OPENJSON(@lines)) THROW 50005,'PURCHASE_UNIT',1;
    UPDATE dbo.purchase_receipts SET total=(SELECT SUM(line_total) FROM dbo.purchase_items WHERE receipt_id=@receipt) WHERE id=@receipt;`,
    { code, supplier, revision, actor: staff.id, lines: JSON.stringify(lines) });
}

function purchaseRevision(input: Record<string, unknown>) {
  if (input.revision === undefined) return null;
  if (typeof input.revision !== "string" || !/^[1-9]\d{0,8}$/.test(input.revision)) throw new SqlRule("INVALID_INPUT");
  return Number(input.revision);
}

export async function commitSqlPurchase(db: SqlConnection, staff: StaffIdentity, input: Record<string, unknown>, post: boolean) {
  const code = codeValue(input.code), revision = purchaseRevision(input);
  await rows(db, `
    DECLARE @receipt uniqueidentifier,@status nvarchar(30),@supplier uniqueidentifier,@name nvarchar(160),@actual int;
    SELECT @receipt=id,@status=status,@supplier=supplier_id,@actual=draft_revision
    FROM dbo.purchase_receipts WITH (UPDLOCK,HOLDLOCK) WHERE code=@code;
    IF @receipt IS NULL THROW 50005,'RECORD_NOT_FOUND',1;
    IF @status<>N'DRAFT' OR (@revision IS NOT NULL AND ISNULL(@actual,0)<>@revision) THROW 50005,'PURCHASE_CHANGED',1;
    IF @post=0 UPDATE dbo.purchase_receipts SET status=N'CANCELLED',updated_at=SYSDATETIMEOFFSET() WHERE id=@receipt;
    ELSE
    BEGIN
      SELECT @name=name FROM dbo.suppliers WHERE id=@supplier AND active=1;
      IF @name IS NULL OR NOT EXISTS(SELECT 1 FROM dbo.purchase_items WHERE receipt_id=@receipt) OR EXISTS(
        SELECT 1 FROM dbo.purchase_items p JOIN dbo.ingredients i ON i.id=p.ingredient_id
        WHERE p.receipt_id=@receipt AND (i.active=0 OR p.qty<=0))
        THROW 50005,'PURCHASE_CHANGED',1;
      DECLARE @now datetimeoffset(6)=SYSDATETIMEOFFSET();
      INSERT dbo.stock_movements(ingredient_id,type,qty_signed,unit_cost_snapshot,receipt_id,event_key,posted_at,actor_id)
        SELECT ingredient_id,N'IN',qty,unit_cost,@receipt,
          N'sql-receipt:'+CONVERT(varchar(36),id),@now,@actor FROM dbo.purchase_items WHERE receipt_id=@receipt;
      UPDATE i SET avg_cost=CONVERT(decimal(24,8),
        CONVERT(decimal(27,8),i.on_hand*i.avg_cost+p.line_total)/CONVERT(decimal(18,6),i.on_hand+p.qty)),
        on_hand=i.on_hand+p.qty,updated_at=@now
        FROM dbo.ingredients i JOIN dbo.purchase_items p ON p.ingredient_id=i.id WHERE p.receipt_id=@receipt;
      UPDATE dbo.purchase_receipts SET status=N'POSTED',posted_at=@now,posted_by=@actor,
        supplier_name_snapshot=@name,updated_at=@now WHERE id=@receipt;
    END`, { code, revision, post, actor: staff.id });
}

export async function saveSqlRecipe(db: SqlConnection, input: Record<string, unknown>) {
  const identity = input.targetId;
  const product = input.product ?? "", variant = input.variant ?? "", topping = input.topping ?? "";
  const sizeId = input.sizeId || null;
  const recipeKind = input.recipeKind ?? (topping ? "topping" : "product");
  const version = input.version === undefined ? null : Number(input.version);
  if (typeof product !== "string" || typeof variant !== "string" || typeof topping !== "string"
    || product.length > 100 || variant.length > 100 || topping.length > 100
    || (identity === undefined ? (!product.trim() && !topping.trim()) : !isUuid(identity))
    || (sizeId !== null && !isUuid(sizeId)) || (recipeKind !== "topping" && recipeKind !== "product")
    || (version !== null && (!Number.isSafeInteger(version) || version < 0 || version > 2147483646)))
    throw new SqlRule("INVALID_INPUT");
  const items = lineObjects(input.lines).map((line) => ({ ingredient: codeValue(line.ingredient),
    quantity: number(line.quantity, true, 6) }));
  if (new Set(items.map((line) => line.ingredient)).size !== items.length) throw new SqlRule("INVALID_INPUT");
  await rows(db, `
    DECLARE @lines TABLE(ingredient nvarchar(32) PRIMARY KEY, qty decimal(18,6));
    INSERT @lines SELECT ingredient,qty FROM OPENJSON(@json)
      WITH (ingredient nvarchar(32) '$.ingredient',qty decimal(18,6) '$.quantity');
    IF EXISTS (SELECT 1 FROM @lines x LEFT JOIN dbo.ingredients i ON i.code=x.ingredient WHERE i.id IS NULL OR i.active=0)
      THROW 50005,'RECORD_NOT_FOUND',1;
    IF @kind=N'topping'
    BEGIN
      DECLARE @id uniqueidentifier=(SELECT id FROM dbo.toppings WITH (UPDLOCK,HOLDLOCK)
        WHERE (@target IS NULL AND name=@topping) OR id=@target);
      IF @id IS NULL THROW 50005,'RECORD_NOT_FOUND',1;
      DELETE FROM dbo.topping_recipe_items WHERE topping_id=@id;
      INSERT dbo.topping_recipe_items(topping_id,ingredient_id,quantity)
        SELECT @id,i.id,x.qty FROM @lines x JOIN dbo.ingredients i ON i.code=x.ingredient;
    END
    ELSE
    BEGIN
      IF @target IS NULL AND (SELECT COUNT(*) FROM dbo.products WHERE name=@product)<>1 THROW 50005,'PRODUCT_NOT_FOUND',1;
      DECLARE @p uniqueidentifier=(SELECT id FROM dbo.products WITH(UPDLOCK,HOLDLOCK) WHERE (@target IS NULL AND name=@product) OR id=@target);
      IF @p IS NULL THROW 50005,'PRODUCT_NOT_FOUND',1;
      DECLARE @v uniqueidentifier=(SELECT id FROM dbo.product_variants WHERE
        ((@target IS NULL AND name=@variant) OR id=@sizeId) AND product_id=@p);
      IF (@variant<>N'' OR @sizeId IS NOT NULL) AND @v IS NULL THROW 50005,'RECORD_NOT_FOUND',1;
      DECLARE @previous uniqueidentifier=(SELECT id FROM dbo.recipes
        WHERE active=1 AND product_id=@p AND (variant_id=@v OR (variant_id IS NULL AND @v IS NULL)));
      IF @version IS NOT NULL AND ISNULL((SELECT version FROM dbo.recipes WHERE id=@previous),0)<>@version
        THROW 50005,'RECIPE_CHANGED',1;
      IF EXISTS (SELECT 1 FROM dbo.recipe_customizations c JOIN dbo.ingredients i ON i.id=c.ingredient_id
        WHERE c.recipe_id=@previous AND NOT EXISTS(SELECT 1 FROM @lines x WHERE x.ingredient=i.code))
        THROW 50005,'RECIPE_CHOICE_INGREDIENT_REQUIRED',1;
      DECLARE @revision int=1+COALESCE((SELECT MAX(version) FROM dbo.recipes WHERE product_id=@p
        AND (variant_id=@v OR (variant_id IS NULL AND @v IS NULL))),0);
      UPDATE dbo.recipes SET active=0 WHERE id=@previous;
      DECLARE @next uniqueidentifier=NEWID();
      INSERT dbo.recipes(id,product_id,variant_id,version) VALUES (@next,@p,@v,@revision);
      INSERT dbo.recipe_items(recipe_id,ingredient_id,quantity)
        SELECT @next,i.id,x.qty FROM @lines x JOIN dbo.ingredients i ON i.code=x.ingredient;
      INSERT dbo.recipe_customizations(recipe_id,ingredient_id,kind,choice,quantity)
        SELECT @next,c.ingredient_id,c.kind,c.choice,
          CONVERT(decimal(18,6),CONVERT(decimal(30,12),c.quantity * next_item.quantity) / prior_item.quantity)
        FROM dbo.recipe_customizations c
        JOIN dbo.recipe_items prior_item ON prior_item.recipe_id=c.recipe_id AND prior_item.ingredient_id=c.ingredient_id
        JOIN dbo.recipe_items next_item ON next_item.recipe_id=@next AND next_item.ingredient_id=c.ingredient_id
        WHERE c.recipe_id=@previous;
    END`, { product: product.trim(), variant: variant.trim(), topping: topping.trim(),
      target: typeof identity === "string" ? identity : null, sizeId, kind: recipeKind, version, json: JSON.stringify(items) });
}
