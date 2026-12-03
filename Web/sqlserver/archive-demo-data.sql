-- One-time cleanup of the verified fixtures on the development copy.
-- Run with sqlcmd -b -v Apply=0 to review, then with Apply=1.
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET NUMERIC_ROUNDABORT OFF;
SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;

IF DB_NAME()<>N'HienCoffeeSqlServer' THROW 50001,'Unexpected target database.',1;
IF '$(Apply)' NOT IN ('0','1') THROW 50001,'Set Apply to 0 or 1.',1;

BEGIN TRANSACTION;

DECLARE @tags TABLE (tag nvarchar(12) PRIMARY KEY);
INSERT @tags VALUES (N'V4423F96B'),(N'VE612B474');

DECLARE @categories TABLE (id uniqueidentifier PRIMARY KEY);
INSERT @categories SELECT c.id FROM dbo.categories c JOIN @tags t ON c.name=N'Danh mục thử '+t.tag;

DECLARE @products TABLE (id uniqueidentifier PRIMARY KEY);
INSERT @products SELECT p.id FROM dbo.products p JOIN dbo.categories c ON c.id=p.category_id
  JOIN @tags t ON c.name=N'Danh mục thử '+t.tag AND p.name=N'Đồ uống thử '+t.tag;

DECLARE @toppings TABLE (id uniqueidentifier PRIMARY KEY);
INSERT @toppings SELECT x.id FROM dbo.toppings x JOIN @tags t ON x.name=N'Topping thử '+t.tag;

IF EXISTS (SELECT 1 FROM dbo.order_items WHERE product_id IN (SELECT id FROM @products))
  OR EXISTS (SELECT 1 FROM dbo.order_item_toppings WHERE topping_id IN (SELECT id FROM @toppings))
  OR EXISTS (SELECT 1 FROM dbo.product_toppings WHERE topping_id IN (SELECT id FROM @toppings)
    AND product_id NOT IN (SELECT id FROM @products))
  OR EXISTS (SELECT 1 FROM dbo.products WHERE category_id IN (SELECT id FROM @categories)
    AND id NOT IN (SELECT id FROM @products))
  THROW 50001,'A catalog fixture is referenced outside the verified sample catalog.',1;

DECLARE @recipes TABLE (id uniqueidentifier PRIMARY KEY);
INSERT @recipes SELECT id FROM dbo.recipes WHERE product_id IN (SELECT id FROM @products);

DELETE FROM dbo.recipe_customizations WHERE recipe_id IN (SELECT id FROM @recipes);
DELETE FROM dbo.recipe_items WHERE recipe_id IN (SELECT id FROM @recipes);
DELETE FROM dbo.recipes WHERE id IN (SELECT id FROM @recipes);
DELETE FROM dbo.product_variants WHERE product_id IN (SELECT id FROM @products);
DECLARE @sizesRemoved int=@@ROWCOUNT;
DELETE FROM dbo.product_toppings WHERE product_id IN (SELECT id FROM @products);
DELETE FROM dbo.topping_recipe_items WHERE topping_id IN (SELECT id FROM @toppings);
DELETE FROM dbo.products WHERE id IN (SELECT id FROM @products);
DECLARE @productsRemoved int=@@ROWCOUNT;
DELETE FROM dbo.toppings WHERE id IN (SELECT id FROM @toppings);
DECLARE @toppingsRemoved int=@@ROWCOUNT;
DELETE FROM dbo.categories WHERE id IN (SELECT id FROM @categories);
DECLARE @categoriesRemoved int=@@ROWCOUNT;

IF EXISTS (SELECT 1 FROM dbo.dining_tables b JOIN @tags t ON b.code=t.tag
    WHERE EXISTS (SELECT 1 FROM dbo.orders WHERE table_id=b.id)
       OR EXISTS (SELECT 1 FROM dbo.table_sessions WHERE table_id=b.id))
  THROW 50001,'A disposable verification table now has history.',1;

DELETE b FROM dbo.dining_tables b JOIN @tags t ON b.code=t.tag;
DECLARE @unusedTablesRemoved int=@@ROWCOUNT;

DECLARE @testIngredients TABLE (id uniqueidentifier PRIMARY KEY);
INSERT @testIngredients SELECT i.id FROM dbo.ingredients i JOIN @tags t ON i.code=t.tag+N'-NL';
IF EXISTS (SELECT 1 FROM dbo.ingredients WHERE id IN (SELECT id FROM @testIngredients) AND reserved<>0)
  OR EXISTS (SELECT 1 FROM dbo.recipe_items WHERE ingredient_id IN (SELECT id FROM @testIngredients))
  OR EXISTS (SELECT 1 FROM dbo.topping_recipe_items WHERE ingredient_id IN (SELECT id FROM @testIngredients))
  THROW 50001,'A verification ingredient is in use.',1;

DECLARE @rename TABLE (old_code nvarchar(40) PRIMARY KEY,new_code nvarchar(40) UNIQUE);
INSERT @rename VALUES
  (N'DEMO61_SUGAR',N'DUONG_CAT'),(N'DEMO61_FRESH_MILK',N'SUA_TUOI'),
  (N'DEMO61_MATCHA',N'MATCHA'),(N'DEMO61_TEA',N'TRA_DEN'),
  (N'DEMO61_PEACH',N'DAO_MIENG'),(N'DEMO61_ORANGE',N'NUOC_CAM'),
  (N'DEMO61_LEMONGRASS',N'SA'),(N'DEMO61_WATER',N'NUOC_LOC'),
  (N'DEMO61_PEARLS',N'TRAN_CHAU'),(N'DEMO61_JELLY',N'THACH_CA_PHE'),
  (N'DEMO61_FOAM',N'KEM_SUA');

IF EXISTS (SELECT 1 FROM @rename map JOIN dbo.ingredients old ON old.code=map.old_code
  JOIN dbo.ingredients current_item ON current_item.code=map.new_code AND current_item.id<>old.id)
  THROW 50001,'A replacement ingredient code already exists.',1;

UPDATE i SET code=map.new_code,updated_at=SYSDATETIMEOFFSET()
  FROM dbo.ingredients i JOIN @rename map ON i.code=map.old_code;
DECLARE @ingredientsRenamed int=@@ROWCOUNT;

DECLARE @receiptCodes TABLE(code nvarchar(40) PRIMARY KEY);
INSERT @receiptCodes VALUES (N'DEMO-OPENING'),(N'DEMO61-RESTOCK');
INSERT @receiptCodes SELECT tag+N'-PN' FROM @tags;

DECLARE @archive TABLE (entity nvarchar(40),entity_id uniqueidentifier,PRIMARY KEY(entity,entity_id));
INSERT @archive SELECT N'ingredients',id FROM @testIngredients;
INSERT @archive SELECT N'purchase_receipts',r.id FROM dbo.purchase_receipts r JOIN @receiptCodes c ON c.code=r.code;
INSERT @archive SELECT N'expenses',e.id FROM dbo.expenses e JOIN @tags t ON e.category=t.tag
  WHERE e.description=N'Chi phí kiểm tra';
INSERT @archive SELECT N'suppliers',s.id FROM dbo.suppliers s
  WHERE (s.code=N'DEMO-NCC' OR EXISTS(SELECT 1 FROM @tags t WHERE s.code=t.tag+N'-NCC'))
    AND NOT EXISTS (SELECT 1 FROM dbo.purchase_receipts r WHERE r.supplier_id=s.id AND r.code NOT IN (SELECT code FROM @receiptCodes));
INSERT @archive SELECT N'orders',o.id FROM dbo.orders o
  WHERE o.code IN (N'H-F99AEB27F0E343E2',N'H-C0A5BD9B2D0C4811',N'H-17D39D180D8E4FC9',N'H-077EE326B16E440B',N'H-2AA74B1CF8674FFC')
    AND o.status IN (N'COMPLETED',N'CANCELLED');
INSERT @archive SELECT N'dining_tables',id FROM dbo.dining_tables WHERE code=N'QRTEST-94617D'
  AND NOT EXISTS(SELECT 1 FROM dbo.orders WHERE table_id=dbo.dining_tables.id AND status NOT IN (N'COMPLETED',N'CANCELLED'));

UPDATE dbo.ingredients SET active=0,updated_at=SYSDATETIMEOFFSET() WHERE active=1 AND id IN (SELECT id FROM @testIngredients);
UPDATE dbo.suppliers SET active=0,updated_at=SYSDATETIMEOFFSET()
  WHERE active=1 AND id IN (SELECT entity_id FROM @archive WHERE entity=N'suppliers');
UPDATE dbo.table_sessions SET closed_at=SYSDATETIMEOFFSET()
  WHERE closed_at IS NULL AND table_id IN (SELECT entity_id FROM @archive WHERE entity=N'dining_tables');
UPDATE dbo.dining_tables SET active=0,updated_at=SYSDATETIMEOFFSET()
  WHERE active=1 AND id IN (SELECT entity_id FROM @archive WHERE entity=N'dining_tables');

-- These markers affect operational reads. The source rows and posted documents remain in SQL Server.
INSERT dbo.audit_logs(action,entity,entity_id,metadata)
  SELECT N'TEST_RECORD_ARCHIVED',a.entity,a.entity_id,N'{"source":"verified_demo_cleanup"}'
  FROM @archive a
  WHERE NOT EXISTS(SELECT 1 FROM dbo.audit_logs x WITH(UPDLOCK,HOLDLOCK)
    WHERE x.action=N'TEST_RECORD_ARCHIVED' AND x.entity=a.entity AND x.entity_id=a.entity_id);

SELECT @productsRemoved AS products_removed,@toppingsRemoved AS toppings_removed,@categoriesRemoved AS categories_removed,
  @sizesRemoved AS sizes_removed,@unusedTablesRemoved AS unused_tables_removed,@ingredientsRenamed AS ingredient_codes_renamed;
SELECT entity,COUNT(*) AS archived FROM @archive GROUP BY entity ORDER BY entity;
SELECT (SELECT COUNT(*) FROM dbo.invoices) AS stored_invoices,(SELECT COUNT(*) FROM dbo.cash_vouchers) AS stored_vouchers,
  (SELECT COUNT(*) FROM dbo.purchase_receipts WHERE status=N'POSTED') AS stored_posted_purchases;
IF '$(Apply)'='1' COMMIT TRANSACTION;
ELSE ROLLBACK TRANSACTION;
