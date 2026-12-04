-- sqlcmd -S "lpc:localhost" -d HienCoffeeSqlServer -E -C -f 65001 -b -v CommitMenu=0 -i expand-menu.sql
-- Use CommitMenu=1 to apply the catalog and sample receipt.
SET NOCOUNT ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;

IF DB_NAME() <> N'HienCoffeeSqlServer'
    THROW 50000, 'Target database must be HienCoffeeSqlServer.', 1;
DECLARE @commit bit = $(CommitMenu);
DECLARE @receiptCode nvarchar(160) = N'PN-MAU-THUC-DON-10';
DECLARE @supplierCode nvarchar(160) = N'NCC-MAU-THUC-DON';

BEGIN TRANSACTION;
DECLARE @lock int;
EXEC @lock = sys.sp_getapplock @Resource=N'hiencoffee-expand-menu-10', @LockMode='Exclusive', @LockTimeout=5000;
IF @lock < 0 THROW 50000, 'Unable to acquire menu expansion lock.', 1;

IF EXISTS (
    SELECT 1 FROM dbo.purchase_receipts r JOIN dbo.audit_logs a ON a.entity_id=r.id
    WHERE r.code=@receiptCode AND a.action=N'MENU_EXPANSION_SAMPLE_RECEIPT'
)
BEGIN
    COMMIT;
    PRINT 'Menu expansion already applied.';
    RETURN;
END;

DECLARE @stock TABLE(code nvarchar(32) PRIMARY KEY, name nvarchar(160), unit nvarchar(12),
    qty decimal(18,6), cost decimal(24,8), threshold decimal(18,6));
INSERT @stock VALUES
    (N'MUOI',N'Muối biển',N'g',500,20,50),
    (N'COT_DUA',N'Nước cốt dừa',N'ml',1500,65,150),
    (N'CACAO',N'Bột cacao',N'g',700,220,70),
    (N'VAI_MIENG',N'Vải ngâm đã tách hạt',N'g',1200,105,120),
    (N'THACH_DUA',N'Thạch dừa thành phẩm',N'g',1000,60,100);

DECLARE @drinks TABLE(slug nvarchar(40) PRIMARY KEY, name nvarchar(160), category nvarchar(160),
    price bigint, description nvarchar(350), id uniqueidentifier NOT NULL DEFAULT NEWID());
INSERT @drinks (slug,name,category,price,description) VALUES
    (N'phin-den-da',N'Phin đen đá',N'Cà phê',30000,N'Cà phê phin đậm, hậu vị rang, dùng cùng đá.'),
    (N'ca-phe-muoi',N'Cà phê muối',N'Cà phê',42000,N'Cà phê phin với lớp kem muối béo nhẹ và vị mặn dịu.'),
    (N'ca-phe-dua',N'Cà phê dừa',N'Cà phê',49000,N'Cà phê phin hòa với cốt dừa và sữa đặc.'),
    (N'cacao-sua-da',N'Cacao sữa đá',N'Cacao',42000,N'Cacao đậm vị hòa cùng sữa tươi, dùng với đá.'),
    (N'tra-sua-tran-chau',N'Trà sữa trân châu',N'Trà',45000,N'Trà đen và sữa tươi, có sẵn một phần trân châu.'),
    (N'tra-vai',N'Trà vải',N'Trà',47000,N'Trà đen thanh nhẹ cùng vải ngâm đã tách hạt.');

DECLARE @recipe TABLE(slug nvarchar(40), ingredient nvarchar(32), qty decimal(18,6),
    PRIMARY KEY(slug,ingredient));
INSERT @recipe VALUES
    (N'phin-den-da',N'CF',23),(N'phin-den-da',N'NUOC_LOC',75),(N'phin-den-da',N'DUONG_CAT',8),
    (N'ca-phe-muoi',N'CF',22),(N'ca-phe-muoi',N'NUOC_LOC',55),(N'ca-phe-muoi',N'MILK',22),(N'ca-phe-muoi',N'KEM_SUA',30),(N'ca-phe-muoi',N'MUOI',0.8),
    (N'ca-phe-dua',N'CF',20),(N'ca-phe-dua',N'NUOC_LOC',50),(N'ca-phe-dua',N'COT_DUA',65),(N'ca-phe-dua',N'MILK',20),
    (N'cacao-sua-da',N'CACAO',16),(N'cacao-sua-da',N'SUA_TUOI',130),(N'cacao-sua-da',N'DUONG_CAT',12),(N'cacao-sua-da',N'NUOC_LOC',25),
    (N'tra-sua-tran-chau',N'TRA_DEN',7),(N'tra-sua-tran-chau',N'NUOC_LOC',110),(N'tra-sua-tran-chau',N'SUA_TUOI',75),(N'tra-sua-tran-chau',N'DUONG_CAT',14),(N'tra-sua-tran-chau',N'TRAN_CHAU',30),
    (N'tra-vai',N'TRA_DEN',5),(N'tra-vai',N'NUOC_LOC',145),(N'tra-vai',N'DUONG_CAT',12),(N'tra-vai',N'VAI_MIENG',50);
INSERT @recipe
    SELECT d.slug, x.ingredient, x.qty FROM @drinks d
    CROSS JOIN (VALUES (N'ICE',120),(N'CUP',1),(N'STRAW',1)) x(ingredient,qty);

DECLARE @newToppings TABLE(name nvarchar(160) PRIMARY KEY, price bigint, ingredient nvarchar(32), qty decimal(18,6));
INSERT @newToppings VALUES
    (N'Thạch dừa',6000,N'THACH_DUA',30),
    (N'Vải miếng',8000,N'VAI_MIENG',30);

DECLARE @offered TABLE(slug nvarchar(40), topping nvarchar(160), PRIMARY KEY(slug,topping));
INSERT @offered VALUES
    (N'phin-den-da',N'Thạch cà phê'),(N'phin-den-da',N'Kem sữa'),
    (N'ca-phe-muoi',N'Thạch cà phê'),(N'ca-phe-muoi',N'Kem sữa'),
    (N'ca-phe-dua',N'Thạch dừa'),(N'ca-phe-dua',N'Thạch cà phê'),
    (N'cacao-sua-da',N'Kem sữa'),(N'cacao-sua-da',N'Trân châu'),
    (N'tra-sua-tran-chau',N'Trân châu'),(N'tra-sua-tran-chau',N'Thạch dừa'),
    (N'tra-vai',N'Thạch dừa'),(N'tra-vai',N'Vải miếng');

IF (SELECT COUNT(*) FROM dbo.products p JOIN dbo.categories c ON c.id=p.category_id WHERE p.active=1 AND c.active=1) <> 4
    THROW 50000, 'Expected four existing public drinks.', 1;
IF EXISTS (SELECT 1 FROM @drinks d JOIN dbo.products p ON p.name=d.name)
    OR EXISTS (SELECT 1 FROM @stock s JOIN dbo.ingredients i ON i.code=s.code)
    OR EXISTS (SELECT 1 FROM @newToppings x JOIN dbo.toppings t ON t.name=x.name)
    OR EXISTS (SELECT 1 FROM dbo.purchase_receipts WHERE code=@receiptCode)
    OR EXISTS (SELECT 1 FROM dbo.suppliers WHERE code=@supplierCode)
    THROW 50000, 'Catalog or sample receipt already exists outside this script.', 1;

IF NOT EXISTS (SELECT 1 FROM dbo.categories WHERE name=N'Cacao')
    INSERT dbo.categories(name) VALUES (N'Cacao');
IF EXISTS (SELECT 1 FROM @drinks d LEFT JOIN dbo.categories c ON c.name=d.category
    WHERE c.id IS NULL OR c.active=0)
    THROW 50000, 'Missing active category.', 1;

INSERT dbo.ingredients(code,name,unit,reorder_level)
    SELECT code,name,unit,threshold FROM @stock;
IF EXISTS (SELECT 1 FROM @recipe x LEFT JOIN dbo.ingredients i ON i.code=x.ingredient
    WHERE i.id IS NULL OR i.active=0)
    THROW 50000, 'Missing active recipe ingredient.', 1;

INSERT dbo.toppings(name,price) SELECT name,price FROM @newToppings;
INSERT dbo.topping_recipe_items(topping_id,ingredient_id,quantity)
    SELECT t.id,i.id,x.qty FROM @newToppings x
    JOIN dbo.toppings t ON t.name=x.name JOIN dbo.ingredients i ON i.code=x.ingredient;
IF EXISTS (SELECT 1 FROM @offered x LEFT JOIN dbo.toppings t ON t.name=x.topping
    WHERE t.id IS NULL OR t.active=0 OR NOT EXISTS
      (SELECT 1 FROM dbo.topping_recipe_items ri WHERE ri.topping_id=t.id))
    THROW 50000, 'Missing active topping recipe.', 1;

INSERT dbo.products(id,category_id,name,description,base_price,image_url)
    SELECT d.id,c.id,d.name,d.description,d.price,N'/images/hien/'+d.slug+N'.webp'
    FROM @drinks d JOIN dbo.categories c ON c.name=d.category;

DECLARE @sizes TABLE(name nvarchar(8) PRIMARY KEY, price_delta bigint, factor decimal(4,2));
INSERT @sizes VALUES (N'S',0,1), (N'M',5000,1.25), (N'L',10000,1.5);
INSERT dbo.product_variants(product_id,name,price_delta)
    SELECT p.id,s.name,s.price_delta FROM @drinks p CROSS JOIN @sizes s;
INSERT dbo.recipes(product_id,variant_id,version)
    SELECT p.id,v.id,1 FROM @drinks p JOIN dbo.product_variants v ON v.product_id=p.id;
INSERT dbo.recipe_items(recipe_id,ingredient_id,quantity)
    SELECT r.id,i.id,x.qty*CASE WHEN x.ingredient IN (N'CUP',N'STRAW') THEN 1 ELSE s.factor END
    FROM @drinks p JOIN @recipe x ON x.slug=p.slug
    JOIN dbo.recipes r ON r.product_id=p.id JOIN dbo.product_variants v ON v.id=r.variant_id
    JOIN @sizes s ON s.name=v.name JOIN dbo.ingredients i ON i.code=x.ingredient;
INSERT dbo.recipe_customizations(recipe_id,ingredient_id,kind,choice,quantity)
    SELECT x.recipe_id,x.ingredient_id,q.kind,q.choice,x.quantity*q.factor
    FROM @drinks p JOIN dbo.recipes r ON r.product_id=p.id JOIN dbo.recipe_items x ON x.recipe_id=r.id
    JOIN dbo.ingredients i ON i.id=x.ingredient_id
    JOIN (VALUES (N'DUONG_CAT',N'sugar',N'PCT_100',1.00),(N'DUONG_CAT',N'sugar',N'PCT_70',0.70),
                 (N'DUONG_CAT',N'sugar',N'PCT_50',0.50),(N'DUONG_CAT',N'sugar',N'NONE',0.00),
                 (N'ICE',N'ice',N'REGULAR',1.00),(N'ICE',N'ice',N'LESS',0.50),(N'ICE',N'ice',N'NONE',0.00))
         q(code,kind,choice,factor) ON q.code=i.code;
INSERT dbo.product_toppings(product_id,topping_id)
    SELECT p.id,t.id FROM @offered x JOIN @drinks p ON p.slug=x.slug JOIN dbo.toppings t ON t.name=x.topping;

DECLARE @supplier uniqueidentifier=NEWID(), @receipt uniqueidentifier=NEWID();
DECLARE @supplierName nvarchar(160)=N'Nhà cung cấp mẫu thực đơn';
DECLARE @now datetimeoffset(6)=SYSDATETIMEOFFSET();
INSERT dbo.suppliers(id,code,name) VALUES (@supplier,@supplierCode,@supplierName);
INSERT dbo.purchase_receipts(id,code,supplier_id,status,total,posted_at,supplier_name_snapshot)
    SELECT @receipt,@receiptCode,@supplier,N'POSTED',SUM(CONVERT(bigint,ROUND(qty*cost,0))),@now,@supplierName FROM @stock;
INSERT dbo.purchase_items(receipt_id,ingredient_id,qty,unit_cost,ingredient_name_snapshot)
    SELECT @receipt,i.id,s.qty,s.cost,i.name FROM @stock s JOIN dbo.ingredients i ON i.code=s.code;
INSERT dbo.stock_movements(ingredient_id,type,qty_signed,unit_cost_snapshot,receipt_id,event_key,posted_at,reason)
    SELECT ingredient_id,N'IN',qty,unit_cost,@receipt,N'sql-receipt:'+CONVERT(varchar(36),id),@now,N'Nhập mẫu cho thực đơn 10 món'
    FROM dbo.purchase_items WHERE receipt_id=@receipt;
UPDATE i SET on_hand=x.qty,avg_cost=CONVERT(decimal(24,8),CONVERT(decimal(27,8),x.line_total)/x.qty),updated_at=@now
    FROM dbo.ingredients i JOIN dbo.purchase_items x ON x.ingredient_id=i.id WHERE x.receipt_id=@receipt;
INSERT dbo.audit_logs(action,entity,entity_id,metadata)
    VALUES (N'MENU_EXPANSION_SAMPLE_RECEIPT',N'purchase_receipts',@receipt,N'{"source":"catalog expansion","payment":"unpaid"}');

SELECT @commit AS applied, p.code AS sample_receipt, p.total, (SELECT COUNT(*) FROM @drinks) AS drinks_added,
    (SELECT COUNT(*) FROM @stock) AS ingredients_added,(SELECT COUNT(*) FROM @newToppings) AS toppings_added,
    (SELECT COUNT(*) FROM dbo.stock_movements WHERE receipt_id=@receipt) AS stock_entries
FROM dbo.purchase_receipts p WHERE p.id=@receipt;
IF @commit=1 COMMIT;
ELSE ROLLBACK;
