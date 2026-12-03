-- SQL Server copy generated from the committed migrations and academic seed data.

-- Run with sqlcmd -b or enable SQLCMD Mode in SSMS. Requires a new database.

USE [master];
IF DB_ID(N'HienCoffeeSqlServer') IS NULL EXEC(N'CREATE DATABASE [HienCoffeeSqlServer]');
GO

USE [HienCoffeeSqlServer];
GO

IF EXISTS (SELECT 1 FROM sys.tables WHERE is_ms_shipped = 0) THROW 50001, 'The copy database must be empty.', 1;
GO

SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET ARITHABORT ON;
SET NUMERIC_ROUNDABORT OFF;
BEGIN TRANSACTION;
BEGIN TRY

CREATE TABLE dbo.[recipe_customizations] (
    [recipe_id] uniqueidentifier NOT NULL,
    [ingredient_id] uniqueidentifier NOT NULL,
    [kind] nvarchar(160) NOT NULL,
    [choice] nvarchar(160) NOT NULL,
    [quantity] decimal(18,6) NOT NULL,
    CONSTRAINT [recipe_customizations_pkey] PRIMARY KEY ([recipe_id], [kind], [choice]),
    CHECK (kind IN ('sugar','ice')),
    CHECK (quantity >= 0 AND (choice <> 'NONE' OR quantity = 0))
);

CREATE TABLE dbo.[accounting_events] (
    [id] uniqueidentifier NOT NULL DEFAULT (NEWID()),
    [event_key] nvarchar(160) NOT NULL,
    [kind] nvarchar(160) NOT NULL,
    [amount] bigint NOT NULL,
    [order_id] uniqueidentifier NULL,
    [expense_id] uniqueidentifier NULL,
    [adjustment_id] uniqueidentifier NULL,
    [recognized_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [created_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [updated_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT [accounting_events_event_key_key] UNIQUE ([event_key]),
    CONSTRAINT [accounting_events_pkey] PRIMARY KEY ([id])
);

CREATE TABLE dbo.[audit_logs] (
    [id] uniqueidentifier NOT NULL DEFAULT (NEWID()),
    [actor_id] uniqueidentifier NULL,
    [action] nvarchar(max) NOT NULL,
    [entity] nvarchar(max) NOT NULL,
    [entity_id] uniqueidentifier NULL,
    [metadata] nvarchar(max) NOT NULL DEFAULT (N'{}'),
    [created_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT [audit_logs_pkey] PRIMARY KEY ([id])
);

CREATE TABLE dbo.[cash_vouchers] (
    [id] uniqueidentifier NOT NULL DEFAULT (NEWID()),
    [code] nvarchar(160) NOT NULL,
    [direction] nvarchar(160) NOT NULL,
    [category] nvarchar(160) NOT NULL,
    [amount] bigint NOT NULL,
    [payment_id] uniqueidentifier NULL,
    [receipt_id] uniqueidentifier NULL,
    [expense_id] uniqueidentifier NULL,
    [posted_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [actor_id] uniqueidentifier NULL,
    [created_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [updated_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT [cash_vouchers_code_key] UNIQUE ([code]),
    CONSTRAINT [cash_vouchers_pkey] PRIMARY KEY ([id]),
    CHECK (amount > 0)
);

CREATE TABLE dbo.[categories] (
    [id] uniqueidentifier NOT NULL DEFAULT (NEWID()),
    [name] nvarchar(160) NOT NULL,
    [active] bit NOT NULL DEFAULT (1),
    [created_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [updated_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT [categories_name_key] UNIQUE ([name]),
    CONSTRAINT [categories_pkey] PRIMARY KEY ([id])
);

CREATE TABLE dbo.[dining_tables] (
    [id] uniqueidentifier NOT NULL DEFAULT (NEWID()),
    [code] nvarchar(160) NOT NULL,
    [active] bit NOT NULL DEFAULT (1),
    [created_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [updated_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT [dining_tables_code_key] UNIQUE ([code]),
    CONSTRAINT [dining_tables_pkey] PRIMARY KEY ([id])
);

CREATE TABLE dbo.[expenses] (
    [id] uniqueidentifier NOT NULL DEFAULT (NEWID()),
    [category] nvarchar(160) NOT NULL,
    [amount] bigint NOT NULL,
    [recognized_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [description] nvarchar(max) NULL,
    [actor_id] uniqueidentifier NULL,
    [created_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [updated_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT [expenses_pkey] PRIMARY KEY ([id]),
    CHECK (amount > 0)
);

CREATE TABLE dbo.[ingredients] (
    [id] uniqueidentifier NOT NULL DEFAULT (NEWID()),
    [code] nvarchar(160) NOT NULL,
    [name] nvarchar(max) NOT NULL,
    [unit] nvarchar(max) NOT NULL,
    [on_hand] decimal(18,6) NOT NULL DEFAULT (0),
    [reserved] decimal(18,6) NOT NULL DEFAULT (0),
    [avg_cost] decimal(24,8) NOT NULL DEFAULT (0),
    [reorder_level] decimal(18,6) NOT NULL DEFAULT (0),
    [active] bit NOT NULL DEFAULT (1),
    [created_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [updated_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT [ingredients_code_key] UNIQUE ([code]),
    CONSTRAINT [ingredients_pkey] PRIMARY KEY ([id]),
    CHECK (on_hand >= reserved AND reserved >= 0 AND avg_cost >= 0 AND reorder_level >= 0)
);

CREATE TABLE dbo.[invoice_adjustments] (
    [id] uniqueidentifier NOT NULL DEFAULT (NEWID()),
    [invoice_id] uniqueidentifier NOT NULL,
    [payment_id] uniqueidentifier NOT NULL,
    [amount] bigint NOT NULL,
    [reason] nvarchar(max) NOT NULL,
    [issued_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [created_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [updated_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT [invoice_adjustments_payment_id_key] UNIQUE ([payment_id]),
    CONSTRAINT [invoice_adjustments_pkey] PRIMARY KEY ([id])
);

CREATE TABLE dbo.[invoices] (
    [id] uniqueidentifier NOT NULL DEFAULT (NEWID()),
    [code] nvarchar(160) NOT NULL,
    [order_id] uniqueidentifier NOT NULL,
    [subtotal] bigint NOT NULL,
    [total] bigint NOT NULL,
    [issued_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [created_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [updated_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT [invoices_code_key] UNIQUE ([code]),
    CONSTRAINT [invoices_order_id_key] UNIQUE ([order_id]),
    CONSTRAINT [invoices_pkey] PRIMARY KEY ([id])
);

CREATE TABLE dbo.[order_feed] (
    [id] bit NOT NULL DEFAULT (1),
    [revision] bigint NOT NULL DEFAULT (0),
    CONSTRAINT [order_feed_pkey] PRIMARY KEY ([id])
);

CREATE TABLE dbo.[order_item_toppings] (
    [id] uniqueidentifier NOT NULL DEFAULT (NEWID()),
    [order_item_id] uniqueidentifier NOT NULL,
    [topping_id] uniqueidentifier NOT NULL,
    [name_snapshot] nvarchar(max) NOT NULL,
    [price_snapshot] bigint NOT NULL,
    [qty] int NOT NULL,
    [created_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [updated_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT [order_item_toppings_order_item_id_topping_id_key] UNIQUE ([order_item_id], [topping_id]),
    CONSTRAINT [order_item_toppings_pkey] PRIMARY KEY ([id]),
    CHECK (qty > 0 AND price_snapshot >= 0)
);

CREATE TABLE dbo.[order_items] (
    [id] uniqueidentifier NOT NULL DEFAULT (NEWID()),
    [order_id] uniqueidentifier NOT NULL,
    [product_id] uniqueidentifier NOT NULL,
    [name_snapshot] nvarchar(max) NOT NULL,
    [variant_snapshot] nvarchar(max) NULL,
    [unit_price] bigint NOT NULL,
    [qty] int NOT NULL,
    [note] nvarchar(max) NULL,
    [sugar] nvarchar(max) NULL,
    [ice] nvarchar(max) NULL,
    [line_total] bigint NOT NULL,
    [created_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [updated_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [base_price_snapshot] bigint NULL,
    [size_delta_snapshot] bigint NULL,
    CONSTRAINT [order_items_pkey] PRIMARY KEY ([id]),
    CHECK (qty > 0 AND unit_price >= 0 AND line_total >= unit_price * qty)
);

CREATE TABLE dbo.[order_recipe_snapshots] (
    [id] uniqueidentifier NOT NULL DEFAULT (NEWID()),
    [order_item_id] uniqueidentifier NOT NULL,
    [ingredient_id] uniqueidentifier NOT NULL,
    [quantity] decimal(18,6) NOT NULL,
    [unit] nvarchar(max) NOT NULL,
    [recipe_version] int NOT NULL,
    [created_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [updated_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT [order_recipe_snapshots_order_item_id_ingredient_id_key] UNIQUE ([order_item_id], [ingredient_id]),
    CONSTRAINT [order_recipe_snapshots_pkey] PRIMARY KEY ([id]),
    CHECK (quantity > 0 AND recipe_version > 0)
);

CREATE TABLE dbo.[orders] (
    [id] uniqueidentifier NOT NULL DEFAULT (NEWID()),
    [code] nvarchar(160) NOT NULL,
    [table_id] uniqueidentifier NULL,
    [session_id] uniqueidentifier NULL,
    [actor_id] uniqueidentifier NULL,
    [source] nvarchar(160) NOT NULL,
    [status] nvarchar(160) NOT NULL DEFAULT (N'PENDING'),
    [total] bigint NOT NULL,
    [idempotency_key] nvarchar(160) NOT NULL,
    [request_hash] nvarchar(max) NOT NULL,
    [completed_at] datetimeoffset(6) NULL,
    [created_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [updated_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [reservation_expires_at] datetimeoffset(6) NULL,
    [table_code_snapshot] nvarchar(max) NULL,
    [cash_requested_at] datetimeoffset(6) NULL,
    CONSTRAINT [orders_code_key] UNIQUE ([code]),
    CONSTRAINT [orders_pkey] PRIMARY KEY ([id]),
    CHECK (source IN ('QR','POS') AND status IN ('PENDING','ACCEPTED','PREPARING','READY','SERVED','COMPLETED','CANCELLED') AND total >= 0),
    CHECK ((source='QR' AND session_id IS NOT NULL AND table_id IS NOT NULL AND actor_id IS NULL) OR (source='POS' AND actor_id IS NOT NULL AND session_id IS NULL)),
    CHECK ((status='COMPLETED' AND completed_at IS NOT NULL) OR (status<>'COMPLETED' AND completed_at IS NULL))
);

CREATE TABLE dbo.[payments] (
    [id] uniqueidentifier NOT NULL DEFAULT (NEWID()),
    [order_id] uniqueidentifier NOT NULL,
    [kind] nvarchar(160) NOT NULL,
    [method] nvarchar(160) NOT NULL,
    [status] nvarchar(160) NOT NULL,
    [amount] bigint NOT NULL,
    [reference] nvarchar(160) NOT NULL,
    [confirmed_at] datetimeoffset(6) NULL,
    [original_payment_id] uniqueidentifier NULL,
    [actor_id] uniqueidentifier NULL,
    [created_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [updated_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [simulated] AS (CONVERT(bit, CASE WHEN method IN ('DEMO_QR','DEMO_TRANSFER') THEN 1 ELSE 0 END)) PERSISTED,
    [idempotency_key] uniqueidentifier NULL,
    [operation] nvarchar(160) NULL,
    [reason] nvarchar(max) NULL,
    CONSTRAINT [payments_pkey] PRIMARY KEY ([id]),
    CONSTRAINT [payments_reference_key] UNIQUE ([reference]),
    CHECK (amount > 0)
);

CREATE TABLE dbo.[product_toppings] (
    [product_id] uniqueidentifier NOT NULL,
    [topping_id] uniqueidentifier NOT NULL,
    [created_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [updated_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT [product_toppings_pkey] PRIMARY KEY ([product_id], [topping_id])
);

CREATE TABLE dbo.[product_variants] (
    [id] uniqueidentifier NOT NULL DEFAULT (NEWID()),
    [product_id] uniqueidentifier NOT NULL,
    [name] nvarchar(160) NOT NULL,
    [price_delta] bigint NOT NULL DEFAULT (0),
    [active] bit NOT NULL DEFAULT (1),
    [created_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [updated_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT [product_variants_id_product_id_key] UNIQUE ([id], [product_id]),
    CONSTRAINT [product_variants_pkey] PRIMARY KEY ([id]),
    CONSTRAINT [product_variants_product_id_name_key] UNIQUE ([product_id], [name]),
    CHECK (price_delta >= 0)
);

CREATE TABLE dbo.[products] (
    [id] uniqueidentifier NOT NULL DEFAULT (NEWID()),
    [category_id] uniqueidentifier NOT NULL,
    [name] nvarchar(160) NOT NULL,
    [description] nvarchar(max) NULL,
    [base_price] bigint NOT NULL,
    [image_url] nvarchar(max) NULL,
    [active] bit NOT NULL DEFAULT (1),
    [created_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [updated_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [available] bit NOT NULL DEFAULT (1),
    CONSTRAINT [products_category_id_name_key] UNIQUE ([category_id], [name]),
    CONSTRAINT [products_pkey] PRIMARY KEY ([id]),
    CHECK (base_price >= 0)
);

CREATE TABLE dbo.[profiles] (
    [id] uniqueidentifier NOT NULL,
    [full_name] nvarchar(max) NOT NULL,
    [role] nvarchar(160) NOT NULL,
    [active] bit NOT NULL DEFAULT (0),
    [created_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [updated_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT [profiles_pkey] PRIMARY KEY ([id]),
    CHECK (role IN ('ADMIN','MANAGER','STAFF','CASHIER','WAREHOUSE','ACCOUNTANT'))
);

CREATE TABLE dbo.[purchase_items] (
    [id] uniqueidentifier NOT NULL DEFAULT (NEWID()),
    [receipt_id] uniqueidentifier NOT NULL,
    [ingredient_id] uniqueidentifier NOT NULL,
    [qty] decimal(18,6) NOT NULL,
    [unit_cost] decimal(24,8) NOT NULL,
    [line_total] AS (CONVERT(bigint, ROUND(qty * unit_cost, 0))) PERSISTED,
    [created_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [updated_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [ingredient_name_snapshot] nvarchar(max) NULL,
    CONSTRAINT [purchase_items_pkey] PRIMARY KEY ([id]),
    CONSTRAINT [purchase_items_receipt_id_ingredient_id_key] UNIQUE ([receipt_id], [ingredient_id]),
    CHECK (qty > 0 AND unit_cost >= 0)
);

CREATE TABLE dbo.[purchase_receipts] (
    [id] uniqueidentifier NOT NULL DEFAULT (NEWID()),
    [code] nvarchar(160) NOT NULL,
    [supplier_id] uniqueidentifier NOT NULL,
    [status] nvarchar(160) NOT NULL DEFAULT (N'DRAFT'),
    [posted_at] datetimeoffset(6) NULL,
    [total] bigint NOT NULL,
    [actor_id] uniqueidentifier NULL,
    [created_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [updated_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [draft_revision] int NULL,
    [posted_by] uniqueidentifier NULL,
    [supplier_name_snapshot] nvarchar(max) NULL,
    CONSTRAINT [purchase_receipts_code_key] UNIQUE ([code]),
    CONSTRAINT [purchase_receipts_pkey] PRIMARY KEY ([id])
);

CREATE TABLE dbo.[recipe_items] (
    [recipe_id] uniqueidentifier NOT NULL,
    [ingredient_id] uniqueidentifier NOT NULL,
    [quantity] decimal(18,6) NOT NULL,
    [created_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [updated_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT [recipe_items_pkey] PRIMARY KEY ([recipe_id], [ingredient_id]),
    CHECK (quantity > 0)
);

CREATE TABLE dbo.[recipes] (
    [id] uniqueidentifier NOT NULL DEFAULT (NEWID()),
    [product_id] uniqueidentifier NOT NULL,
    [variant_id] uniqueidentifier NULL,
    [version] int NOT NULL,
    [active] bit NOT NULL DEFAULT (1),
    [created_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [updated_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT [recipes_pkey] PRIMARY KEY ([id]),
    CONSTRAINT [recipes_product_id_variant_id_version_key] UNIQUE ([product_id], [variant_id], [version]),
    CHECK (version > 0)
);

CREATE TABLE dbo.[reservations] (
    [id] uniqueidentifier NOT NULL DEFAULT (NEWID()),
    [order_id] uniqueidentifier NOT NULL,
    [ingredient_id] uniqueidentifier NOT NULL,
    [qty] decimal(18,6) NOT NULL,
    [status] nvarchar(160) NOT NULL,
    [created_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [updated_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT [reservations_order_id_ingredient_id_key] UNIQUE ([order_id], [ingredient_id]),
    CONSTRAINT [reservations_pkey] PRIMARY KEY ([id]),
    CHECK (qty > 0 AND status IN ('HELD','RELEASED','CONSUMED'))
);

CREATE TABLE dbo.[stock_movements] (
    [id] uniqueidentifier NOT NULL DEFAULT (NEWID()),
    [ingredient_id] uniqueidentifier NOT NULL,
    [type] nvarchar(160) NOT NULL,
    [qty_signed] decimal(18,6) NOT NULL,
    [unit_cost_snapshot] decimal(24,8) NOT NULL,
    [value] AS (CONVERT(bigint, ROUND(ABS(qty_signed) * unit_cost_snapshot, 0))) PERSISTED,
    [order_id] uniqueidentifier NULL,
    [receipt_id] uniqueidentifier NULL,
    [event_key] nvarchar(160) NOT NULL,
    [posted_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [actor_id] uniqueidentifier NULL,
    [reason] nvarchar(max) NULL,
    [created_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [updated_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT [stock_movements_event_key_key] UNIQUE ([event_key]),
    CONSTRAINT [stock_movements_pkey] PRIMARY KEY ([id])
);

CREATE TABLE dbo.[suppliers] (
    [id] uniqueidentifier NOT NULL DEFAULT (NEWID()),
    [code] nvarchar(160) NOT NULL,
    [name] nvarchar(max) NOT NULL,
    [phone] nvarchar(max) NULL,
    [address] nvarchar(max) NULL,
    [active] bit NOT NULL DEFAULT (1),
    [created_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [updated_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT [suppliers_code_key] UNIQUE ([code]),
    CONSTRAINT [suppliers_pkey] PRIMARY KEY ([id])
);

CREATE TABLE dbo.[table_sessions] (
    [id] uniqueidentifier NOT NULL DEFAULT (NEWID()),
    [table_id] uniqueidentifier NOT NULL,
    [token_hash] nvarchar(160) NOT NULL,
    [expires_at] datetimeoffset(6) NOT NULL,
    [closed_at] datetimeoffset(6) NULL,
    [created_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [updated_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT [table_sessions_id_table_id_key] UNIQUE ([id], [table_id]),
    CONSTRAINT [table_sessions_pkey] PRIMARY KEY ([id]),
    CONSTRAINT [table_sessions_token_hash_key] UNIQUE ([token_hash]),
    CHECK (expires_at > created_at),
    CHECK (LEN(token_hash) = 64)
);

CREATE TABLE dbo.[topping_recipe_items] (
    [topping_id] uniqueidentifier NOT NULL,
    [ingredient_id] uniqueidentifier NOT NULL,
    [quantity] decimal(18,6) NOT NULL,
    [created_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [updated_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT [topping_recipe_items_pkey] PRIMARY KEY ([topping_id], [ingredient_id]),
    CHECK (quantity > 0)
);

CREATE TABLE dbo.[toppings] (
    [id] uniqueidentifier NOT NULL DEFAULT (NEWID()),
    [name] nvarchar(160) NOT NULL,
    [price] bigint NOT NULL,
    [active] bit NOT NULL DEFAULT (1),
    [created_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    [updated_at] datetimeoffset(6) NOT NULL DEFAULT (TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')),
    CONSTRAINT [toppings_name_key] UNIQUE ([name]),
    CONSTRAINT [toppings_pkey] PRIMARY KEY ([id]),
    CHECK (price >= 0)
);

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'2fbbc8b3-908a-488f-bc9a-5cf12d44b60a', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'MORE', N'180.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'2fbbc8b3-908a-488f-bc9a-5cf12d44b60a', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'REGULAR', N'150.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'2fbbc8b3-908a-488f-bc9a-5cf12d44b60a', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'LESS', N'75.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'2fbbc8b3-908a-488f-bc9a-5cf12d44b60a', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'NONE', N'0.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'2fbbc8b3-908a-488f-bc9a-5cf12d44b60a', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_100', N'5.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'2fbbc8b3-908a-488f-bc9a-5cf12d44b60a', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_70', N'3.500000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'2fbbc8b3-908a-488f-bc9a-5cf12d44b60a', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_50', N'2.500000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'2fbbc8b3-908a-488f-bc9a-5cf12d44b60a', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_30', N'1.500000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'2fbbc8b3-908a-488f-bc9a-5cf12d44b60a', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'NONE', N'0.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'fe2bd329-34ea-4aac-8ad5-d981e417e8a5', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'MORE', N'216.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'fe2bd329-34ea-4aac-8ad5-d981e417e8a5', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'REGULAR', N'180.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'fe2bd329-34ea-4aac-8ad5-d981e417e8a5', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'LESS', N'90.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'fe2bd329-34ea-4aac-8ad5-d981e417e8a5', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'NONE', N'0.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'fe2bd329-34ea-4aac-8ad5-d981e417e8a5', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_100', N'6.250000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'fe2bd329-34ea-4aac-8ad5-d981e417e8a5', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_70', N'4.375000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'fe2bd329-34ea-4aac-8ad5-d981e417e8a5', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_50', N'3.125000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'fe2bd329-34ea-4aac-8ad5-d981e417e8a5', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_30', N'1.875000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'fe2bd329-34ea-4aac-8ad5-d981e417e8a5', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'NONE', N'0.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'3a934d09-b5f7-4b2c-be75-ad3dc4856724', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'MORE', N'252.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'3a934d09-b5f7-4b2c-be75-ad3dc4856724', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'REGULAR', N'210.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'3a934d09-b5f7-4b2c-be75-ad3dc4856724', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'LESS', N'105.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'3a934d09-b5f7-4b2c-be75-ad3dc4856724', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'NONE', N'0.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'3a934d09-b5f7-4b2c-be75-ad3dc4856724', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_100', N'7.500000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'3a934d09-b5f7-4b2c-be75-ad3dc4856724', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_70', N'5.250000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'3a934d09-b5f7-4b2c-be75-ad3dc4856724', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_50', N'3.750000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'3a934d09-b5f7-4b2c-be75-ad3dc4856724', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_30', N'2.250000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'3a934d09-b5f7-4b2c-be75-ad3dc4856724', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'NONE', N'0.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'1ed6a441-0bf8-46ad-ab4a-0a42e44dbd9d', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'MORE', N'180.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'1ed6a441-0bf8-46ad-ab4a-0a42e44dbd9d', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'REGULAR', N'150.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'1ed6a441-0bf8-46ad-ab4a-0a42e44dbd9d', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'LESS', N'75.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'1ed6a441-0bf8-46ad-ab4a-0a42e44dbd9d', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'NONE', N'0.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'c1c1a662-3117-4818-8bb8-d1bb9edbcd70', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'MORE', N'216.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'c1c1a662-3117-4818-8bb8-d1bb9edbcd70', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'REGULAR', N'180.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'c1c1a662-3117-4818-8bb8-d1bb9edbcd70', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'LESS', N'90.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'c1c1a662-3117-4818-8bb8-d1bb9edbcd70', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'NONE', N'0.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'8ddb9045-6f7c-4baf-8f72-1faf4108993d', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'MORE', N'252.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'8ddb9045-6f7c-4baf-8f72-1faf4108993d', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'REGULAR', N'210.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'8ddb9045-6f7c-4baf-8f72-1faf4108993d', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'LESS', N'105.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'8ddb9045-6f7c-4baf-8f72-1faf4108993d', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'NONE', N'0.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'b08a235d-2814-4900-8ffc-e6731502f340', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'MORE', N'180.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'b08a235d-2814-4900-8ffc-e6731502f340', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'REGULAR', N'150.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'b08a235d-2814-4900-8ffc-e6731502f340', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'LESS', N'75.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'b08a235d-2814-4900-8ffc-e6731502f340', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'NONE', N'0.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'b08a235d-2814-4900-8ffc-e6731502f340', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_100', N'12.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'b08a235d-2814-4900-8ffc-e6731502f340', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_70', N'8.400000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'b08a235d-2814-4900-8ffc-e6731502f340', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_50', N'6.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'b08a235d-2814-4900-8ffc-e6731502f340', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_30', N'3.600000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'b08a235d-2814-4900-8ffc-e6731502f340', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'NONE', N'0.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'e35407c3-c723-477b-b457-588739499118', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'MORE', N'216.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'e35407c3-c723-477b-b457-588739499118', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'REGULAR', N'180.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'e35407c3-c723-477b-b457-588739499118', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'LESS', N'90.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'e35407c3-c723-477b-b457-588739499118', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'NONE', N'0.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'e35407c3-c723-477b-b457-588739499118', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_100', N'15.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'e35407c3-c723-477b-b457-588739499118', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_70', N'10.500000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'e35407c3-c723-477b-b457-588739499118', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_50', N'7.500000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'e35407c3-c723-477b-b457-588739499118', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_30', N'4.500000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'e35407c3-c723-477b-b457-588739499118', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'NONE', N'0.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'a0bc5f37-bb2d-4c89-a2d9-f03e4a32977a', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'MORE', N'252.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'a0bc5f37-bb2d-4c89-a2d9-f03e4a32977a', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'REGULAR', N'210.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'a0bc5f37-bb2d-4c89-a2d9-f03e4a32977a', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'LESS', N'105.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'a0bc5f37-bb2d-4c89-a2d9-f03e4a32977a', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'NONE', N'0.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'a0bc5f37-bb2d-4c89-a2d9-f03e4a32977a', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_100', N'18.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'a0bc5f37-bb2d-4c89-a2d9-f03e4a32977a', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_70', N'12.600000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'a0bc5f37-bb2d-4c89-a2d9-f03e4a32977a', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_50', N'9.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'a0bc5f37-bb2d-4c89-a2d9-f03e4a32977a', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_30', N'5.400000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'a0bc5f37-bb2d-4c89-a2d9-f03e4a32977a', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'NONE', N'0.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'3002d950-4e50-43ad-ad7f-758a207e1bc2', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'MORE', N'180.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'3002d950-4e50-43ad-ad7f-758a207e1bc2', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'REGULAR', N'150.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'3002d950-4e50-43ad-ad7f-758a207e1bc2', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'LESS', N'75.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'3002d950-4e50-43ad-ad7f-758a207e1bc2', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'NONE', N'0.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'3002d950-4e50-43ad-ad7f-758a207e1bc2', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_100', N'16.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'3002d950-4e50-43ad-ad7f-758a207e1bc2', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_70', N'11.200000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'3002d950-4e50-43ad-ad7f-758a207e1bc2', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_50', N'8.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'3002d950-4e50-43ad-ad7f-758a207e1bc2', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_30', N'4.800000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'3002d950-4e50-43ad-ad7f-758a207e1bc2', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'NONE', N'0.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'de8899d4-2582-4fb3-bb7d-bff54f08712f', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'MORE', N'216.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'de8899d4-2582-4fb3-bb7d-bff54f08712f', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'REGULAR', N'180.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'de8899d4-2582-4fb3-bb7d-bff54f08712f', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'LESS', N'90.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'de8899d4-2582-4fb3-bb7d-bff54f08712f', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'NONE', N'0.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'de8899d4-2582-4fb3-bb7d-bff54f08712f', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_100', N'20.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'de8899d4-2582-4fb3-bb7d-bff54f08712f', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_70', N'14.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'de8899d4-2582-4fb3-bb7d-bff54f08712f', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_50', N'10.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'de8899d4-2582-4fb3-bb7d-bff54f08712f', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_30', N'6.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'de8899d4-2582-4fb3-bb7d-bff54f08712f', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'NONE', N'0.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'd760961a-fcb7-4205-ad57-68fe224c9a5a', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'MORE', N'252.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'd760961a-fcb7-4205-ad57-68fe224c9a5a', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'REGULAR', N'210.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'd760961a-fcb7-4205-ad57-68fe224c9a5a', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'LESS', N'105.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'd760961a-fcb7-4205-ad57-68fe224c9a5a', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ice', N'NONE', N'0.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'd760961a-fcb7-4205-ad57-68fe224c9a5a', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_100', N'24.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'd760961a-fcb7-4205-ad57-68fe224c9a5a', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_70', N'16.800000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'd760961a-fcb7-4205-ad57-68fe224c9a5a', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_50', N'12.000000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'd760961a-fcb7-4205-ad57-68fe224c9a5a', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'PCT_30', N'7.200000');

INSERT dbo.[recipe_customizations] ([recipe_id], [ingredient_id], [kind], [choice], [quantity]) VALUES (N'd760961a-fcb7-4205-ad57-68fe224c9a5a', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'sugar', N'NONE', N'0.000000');

INSERT dbo.[categories] ([id], [name], [active], [created_at], [updated_at]) VALUES (N'5780aa12-46ef-40f8-9a43-55ac2878736b', N'Cà phê', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[categories] ([id], [name], [active], [created_at], [updated_at]) VALUES (N'c7c9a0f6-98ae-4ba5-88d8-61f44d71e661', N'Trà', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[categories] ([id], [name], [active], [created_at], [updated_at]) VALUES (N'9ebfc04a-b62d-4fa9-aca2-f7969e0d6abb', N'Matcha', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[dining_tables] ([id], [code], [active], [created_at], [updated_at]) VALUES (N'825f0f33-c7da-44e3-a0b8-96ecad7c4330', N'B01', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[dining_tables] ([id], [code], [active], [created_at], [updated_at]) VALUES (N'eeebdeb9-181d-4f62-b5bb-87b58e71b797', N'B02', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[dining_tables] ([id], [code], [active], [created_at], [updated_at]) VALUES (N'3f0eb52e-25df-4fcf-a18a-9aa74fd4b7a4', N'B03', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[dining_tables] ([id], [code], [active], [created_at], [updated_at]) VALUES (N'7f4e9c4a-f3f8-4c1c-92d1-0bc9b897ee3d', N'B04', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[dining_tables] ([id], [code], [active], [created_at], [updated_at]) VALUES (N'0d991731-9d8c-47d8-95da-fe518bb5e8e0', N'B05', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[dining_tables] ([id], [code], [active], [created_at], [updated_at]) VALUES (N'20f1f4ed-d459-4bd5-8759-eaa73c97e4b1', N'B06', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[dining_tables] ([id], [code], [active], [created_at], [updated_at]) VALUES (N'274be691-df34-443a-9c1e-8f3b6f49e977', N'B07', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[dining_tables] ([id], [code], [active], [created_at], [updated_at]) VALUES (N'73be9068-2a1d-4240-b399-2e46cd4691eb', N'B08', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[dining_tables] ([id], [code], [active], [created_at], [updated_at]) VALUES (N'077326e5-b4c7-47a8-9e6a-065f6ab38f7f', N'B09', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[dining_tables] ([id], [code], [active], [created_at], [updated_at]) VALUES (N'24294057-fdbc-44bb-b2e2-8fd3f6afc3c2', N'B10', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[ingredients] ([id], [code], [name], [unit], [on_hand], [reserved], [avg_cost], [reorder_level], [active], [created_at], [updated_at]) VALUES (N'b2872ee9-cf8e-4cf1-ab22-691e46987331', N'CF', N'Cà phê', N'g', N'1000.000000', N'0.000000', N'200.00000000', N'100.000000', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[ingredients] ([id], [code], [name], [unit], [on_hand], [reserved], [avg_cost], [reorder_level], [active], [created_at], [updated_at]) VALUES (N'dbd4fa29-c967-4b97-9f56-2bafd533436e', N'MILK', N'Sữa đặc', N'ml', N'1000.000000', N'0.000000', N'100.00000000', N'100.000000', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[ingredients] ([id], [code], [name], [unit], [on_hand], [reserved], [avg_cost], [reorder_level], [active], [created_at], [updated_at]) VALUES (N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'ICE', N'Đá', N'g', N'3000.000000', N'0.000000', N'3.33333333', N'300.000000', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[ingredients] ([id], [code], [name], [unit], [on_hand], [reserved], [avg_cost], [reorder_level], [active], [created_at], [updated_at]) VALUES (N'adffb418-fa8e-4b71-888b-fffad51ced90', N'CUP', N'Ly', N'piece', N'100.000000', N'0.000000', N'2000.00000000', N'10.000000', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[ingredients] ([id], [code], [name], [unit], [on_hand], [reserved], [avg_cost], [reorder_level], [active], [created_at], [updated_at]) VALUES (N'6d4dbcb5-82dc-4e84-b8aa-4cd7a6a0f0c0', N'STRAW', N'Ống hút', N'piece', N'100.000000', N'0.000000', N'500.00000000', N'10.000000', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[ingredients] ([id], [code], [name], [unit], [on_hand], [reserved], [avg_cost], [reorder_level], [active], [created_at], [updated_at]) VALUES (N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'DEMO61_SUGAR', N'Đường cát', N'g', N'1000.000000', N'0.000000', N'30.00000000', N'0.000000', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127));

INSERT dbo.[ingredients] ([id], [code], [name], [unit], [on_hand], [reserved], [avg_cost], [reorder_level], [active], [created_at], [updated_at]) VALUES (N'61491af0-b9c8-456b-a74a-5d4b7e85f667', N'DEMO61_FRESH_MILK', N'Sữa tươi', N'ml', N'2500.000000', N'0.000000', N'36.00000000', N'0.000000', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127));

INSERT dbo.[ingredients] ([id], [code], [name], [unit], [on_hand], [reserved], [avg_cost], [reorder_level], [active], [created_at], [updated_at]) VALUES (N'd485aec9-1c44-40d7-a3a2-021e53cb2353', N'DEMO61_MATCHA', N'Bột matcha', N'g', N'100.000000', N'0.000000', N'900.00000000', N'0.000000', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127));

INSERT dbo.[ingredients] ([id], [code], [name], [unit], [on_hand], [reserved], [avg_cost], [reorder_level], [active], [created_at], [updated_at]) VALUES (N'e6a5f57c-0767-433f-8e74-28d343e03755', N'DEMO61_TEA', N'Trà đen', N'g', N'100.000000', N'0.000000', N'180.00000000', N'0.000000', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127));

INSERT dbo.[ingredients] ([id], [code], [name], [unit], [on_hand], [reserved], [avg_cost], [reorder_level], [active], [created_at], [updated_at]) VALUES (N'812c2548-1b15-4735-a50d-9725908d7009', N'DEMO61_PEACH', N'Đào miếng', N'g', N'1000.000000', N'0.000000', N'115.00000000', N'0.000000', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127));

INSERT dbo.[ingredients] ([id], [code], [name], [unit], [on_hand], [reserved], [avg_cost], [reorder_level], [active], [created_at], [updated_at]) VALUES (N'eba31f0e-ed7c-4c5e-8581-9356a8083208', N'DEMO61_ORANGE', N'Nước cam', N'ml', N'1000.000000', N'0.000000', N'45.00000000', N'0.000000', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127));

INSERT dbo.[ingredients] ([id], [code], [name], [unit], [on_hand], [reserved], [avg_cost], [reorder_level], [active], [created_at], [updated_at]) VALUES (N'755aff0b-12cf-431e-b1d4-0dcf0af84ac6', N'DEMO61_LEMONGRASS', N'Sả', N'g', N'250.000000', N'0.000000', N'35.00000000', N'0.000000', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127));

INSERT dbo.[ingredients] ([id], [code], [name], [unit], [on_hand], [reserved], [avg_cost], [reorder_level], [active], [created_at], [updated_at]) VALUES (N'210ffa0d-6061-46b3-a362-88e48efcde7b', N'DEMO61_WATER', N'Nước lọc', N'ml', N'4000.000000', N'0.000000', N'1.00000000', N'0.000000', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127));

INSERT dbo.[ingredients] ([id], [code], [name], [unit], [on_hand], [reserved], [avg_cost], [reorder_level], [active], [created_at], [updated_at]) VALUES (N'b5170f14-52c2-493f-85c6-cdee851c1aef', N'DEMO61_PEARLS', N'Trân châu đã nấu', N'g', N'1200.000000', N'0.000000', N'65.00000000', N'0.000000', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127));

INSERT dbo.[ingredients] ([id], [code], [name], [unit], [on_hand], [reserved], [avg_cost], [reorder_level], [active], [created_at], [updated_at]) VALUES (N'1271ed60-da8f-4899-a41f-81110934d5cf', N'DEMO61_JELLY', N'Thạch cà phê thành phẩm', N'g', N'1000.000000', N'0.000000', N'75.00000000', N'0.000000', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127));

INSERT dbo.[ingredients] ([id], [code], [name], [unit], [on_hand], [reserved], [avg_cost], [reorder_level], [active], [created_at], [updated_at]) VALUES (N'f66de9b8-51bf-42b6-afd7-30d36e98e017', N'DEMO61_FOAM', N'Kem sữa dùng cho milk foam', N'ml', N'1000.000000', N'0.000000', N'100.00000000', N'0.000000', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127));

INSERT dbo.[order_feed] ([id], [revision]) VALUES (1, N'0');

INSERT dbo.[product_toppings] ([product_id], [topping_id], [created_at], [updated_at]) VALUES (N'baffe86f-d161-415c-9d64-59f66504dadb', N'e5e07d31-02ec-44bd-99dc-b54bd598334b', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[product_toppings] ([product_id], [topping_id], [created_at], [updated_at]) VALUES (N'baffe86f-d161-415c-9d64-59f66504dadb', N'6ed676b6-d907-4989-b851-4e54ae224217', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[product_toppings] ([product_id], [topping_id], [created_at], [updated_at]) VALUES (N'89c9fc53-122d-464f-b8a2-076cee45f629', N'72de60cc-fafc-4f36-ab5a-277f7e56f661', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[product_toppings] ([product_id], [topping_id], [created_at], [updated_at]) VALUES (N'89c9fc53-122d-464f-b8a2-076cee45f629', N'e5e07d31-02ec-44bd-99dc-b54bd598334b', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[product_toppings] ([product_id], [topping_id], [created_at], [updated_at]) VALUES (N'08de2fe5-4b80-4a45-975d-955a8c5bc22d', N'72de60cc-fafc-4f36-ab5a-277f7e56f661', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[product_toppings] ([product_id], [topping_id], [created_at], [updated_at]) VALUES (N'08de2fe5-4b80-4a45-975d-955a8c5bc22d', N'6ed676b6-d907-4989-b851-4e54ae224217', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[product_toppings] ([product_id], [topping_id], [created_at], [updated_at]) VALUES (N'624bf36a-1f5c-474e-aa74-74b5757c8d60', N'72de60cc-fafc-4f36-ab5a-277f7e56f661', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[product_variants] ([id], [product_id], [name], [price_delta], [active], [created_at], [updated_at]) VALUES (N'ba2f2c57-40a7-423f-9a79-d2c7d228207a', N'baffe86f-d161-415c-9d64-59f66504dadb', N'S', N'0', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[product_variants] ([id], [product_id], [name], [price_delta], [active], [created_at], [updated_at]) VALUES (N'cc74e7c2-2106-4d02-8c30-bde0a748a838', N'baffe86f-d161-415c-9d64-59f66504dadb', N'M', N'5000', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[product_variants] ([id], [product_id], [name], [price_delta], [active], [created_at], [updated_at]) VALUES (N'abffde9e-cab3-40d2-9db0-f1b2d01bf218', N'baffe86f-d161-415c-9d64-59f66504dadb', N'L', N'10000', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[product_variants] ([id], [product_id], [name], [price_delta], [active], [created_at], [updated_at]) VALUES (N'cfb560d8-6146-4946-8c0f-41e77acd1c7e', N'89c9fc53-122d-464f-b8a2-076cee45f629', N'S', N'0', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[product_variants] ([id], [product_id], [name], [price_delta], [active], [created_at], [updated_at]) VALUES (N'18af22a5-1af4-4b50-ba69-d85e46123620', N'89c9fc53-122d-464f-b8a2-076cee45f629', N'M', N'5000', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[product_variants] ([id], [product_id], [name], [price_delta], [active], [created_at], [updated_at]) VALUES (N'c2e9169b-054c-483d-adfb-c053cf91f1a9', N'89c9fc53-122d-464f-b8a2-076cee45f629', N'L', N'10000', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[product_variants] ([id], [product_id], [name], [price_delta], [active], [created_at], [updated_at]) VALUES (N'fd3fe9d6-85fa-4ee0-adb7-515d71f49b46', N'08de2fe5-4b80-4a45-975d-955a8c5bc22d', N'S', N'0', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[product_variants] ([id], [product_id], [name], [price_delta], [active], [created_at], [updated_at]) VALUES (N'3be6e03f-0faf-489e-89bd-29fa281ca240', N'08de2fe5-4b80-4a45-975d-955a8c5bc22d', N'M', N'5000', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[product_variants] ([id], [product_id], [name], [price_delta], [active], [created_at], [updated_at]) VALUES (N'5a8e6687-9e02-4ba5-887e-5169f5aafce6', N'08de2fe5-4b80-4a45-975d-955a8c5bc22d', N'L', N'10000', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[product_variants] ([id], [product_id], [name], [price_delta], [active], [created_at], [updated_at]) VALUES (N'b5883c1e-8618-46c1-87f6-a0b5579ffa6a', N'624bf36a-1f5c-474e-aa74-74b5757c8d60', N'S', N'0', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[product_variants] ([id], [product_id], [name], [price_delta], [active], [created_at], [updated_at]) VALUES (N'cde1b03a-2ea7-48ad-9be9-7dae9e2650e6', N'624bf36a-1f5c-474e-aa74-74b5757c8d60', N'M', N'5000', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[product_variants] ([id], [product_id], [name], [price_delta], [active], [created_at], [updated_at]) VALUES (N'2c95c0f8-efe4-4077-9106-1fa315bc1a0c', N'624bf36a-1f5c-474e-aa74-74b5757c8d60', N'L', N'10000', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[products] ([id], [category_id], [name], [description], [base_price], [image_url], [active], [created_at], [updated_at], [available]) VALUES (N'baffe86f-d161-415c-9d64-59f66504dadb', N'5780aa12-46ef-40f8-9a43-55ac2878736b', N'Cà phê sữa', N'Cà phê phin đậm vị quyện sữa đặc. Các mức đường chỉ áp dụng cho đường thêm, sữa đặc vẫn có đường.', N'35000', N'/images/hien/ca-phe-sua.webp', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.832+00:00', 127), 1);

INSERT dbo.[products] ([id], [category_id], [name], [description], [base_price], [image_url], [active], [created_at], [updated_at], [available]) VALUES (N'89c9fc53-122d-464f-b8a2-076cee45f629', N'5780aa12-46ef-40f8-9a43-55ac2878736b', N'Bạc xỉu', N'Sữa tươi và sữa đặc điểm chút cà phê phin, béo dịu và thơm nhẹ.', N'40000', N'/images/hien/bac-xiu.webp', 0, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.832+00:00', 127), 1);

INSERT dbo.[products] ([id], [category_id], [name], [description], [base_price], [image_url], [active], [created_at], [updated_at], [available]) VALUES (N'08de2fe5-4b80-4a45-975d-955a8c5bc22d', N'9ebfc04a-b62d-4fa9-aca2-f7969e0d6abb', N'Matcha Latte', N'Matcha đánh mịn cùng sữa tươi, vị trà xanh rõ và hậu vị dịu.', N'45000', N'/images/hien/matcha-latte.webp', 0, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.832+00:00', 127), 1);

INSERT dbo.[products] ([id], [category_id], [name], [description], [base_price], [image_url], [active], [created_at], [updated_at], [available]) VALUES (N'624bf36a-1f5c-474e-aa74-74b5757c8d60', N'c7c9a0f6-98ae-4ba5-88d8-61f44d71e661', N'Trà đào cam sả', N'Trà đen ủ cùng sả, thêm nước cam và đào miếng.', N'50000', N'/images/hien/tra-dao.webp', 0, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.832+00:00', 127), 1);

INSERT dbo.[purchase_items] ([id], [receipt_id], [ingredient_id], [qty], [unit_cost], [created_at], [updated_at], [ingredient_name_snapshot]) VALUES (N'57a96414-ace1-451e-98b1-8bd18ca0a1fc', N'96a1b28e-dac3-40a5-954e-e5f2c608537e', N'b2872ee9-cf8e-4cf1-ab22-691e46987331', N'1000.000000', N'200.00000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), NULL);

INSERT dbo.[purchase_items] ([id], [receipt_id], [ingredient_id], [qty], [unit_cost], [created_at], [updated_at], [ingredient_name_snapshot]) VALUES (N'b84c450c-41f8-491d-a0cb-6c714cc68203', N'96a1b28e-dac3-40a5-954e-e5f2c608537e', N'dbd4fa29-c967-4b97-9f56-2bafd533436e', N'1000.000000', N'100.00000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), NULL);

INSERT dbo.[purchase_items] ([id], [receipt_id], [ingredient_id], [qty], [unit_cost], [created_at], [updated_at], [ingredient_name_snapshot]) VALUES (N'1a204747-76ea-4d47-900f-0ab9eee2453e', N'96a1b28e-dac3-40a5-954e-e5f2c608537e', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'3000.000000', N'3.33333333', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), NULL);

INSERT dbo.[purchase_items] ([id], [receipt_id], [ingredient_id], [qty], [unit_cost], [created_at], [updated_at], [ingredient_name_snapshot]) VALUES (N'ba4fe979-7321-4c11-b2f0-77b81f500c09', N'96a1b28e-dac3-40a5-954e-e5f2c608537e', N'adffb418-fa8e-4b71-888b-fffad51ced90', N'100.000000', N'2000.00000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), NULL);

INSERT dbo.[purchase_items] ([id], [receipt_id], [ingredient_id], [qty], [unit_cost], [created_at], [updated_at], [ingredient_name_snapshot]) VALUES (N'847ffeef-d046-45ba-b9aa-45578a75c6ae', N'96a1b28e-dac3-40a5-954e-e5f2c608537e', N'6d4dbcb5-82dc-4e84-b8aa-4cd7a6a0f0c0', N'100.000000', N'500.00000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), NULL);

INSERT dbo.[purchase_items] ([id], [receipt_id], [ingredient_id], [qty], [unit_cost], [created_at], [updated_at], [ingredient_name_snapshot]) VALUES (N'fd16673e-1ad5-4b55-9b98-2fbefacc7de8', N'45543b97-0c19-4e86-8c12-d192cbc8b0ae', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'1000.000000', N'30.00000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), NULL);

INSERT dbo.[purchase_items] ([id], [receipt_id], [ingredient_id], [qty], [unit_cost], [created_at], [updated_at], [ingredient_name_snapshot]) VALUES (N'a566cfba-30a2-4ddd-9c7c-8ba63035fe6c', N'45543b97-0c19-4e86-8c12-d192cbc8b0ae', N'61491af0-b9c8-456b-a74a-5d4b7e85f667', N'2500.000000', N'36.00000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), NULL);

INSERT dbo.[purchase_items] ([id], [receipt_id], [ingredient_id], [qty], [unit_cost], [created_at], [updated_at], [ingredient_name_snapshot]) VALUES (N'14c1e26c-ed19-4364-9eb9-0275f5f22b0d', N'45543b97-0c19-4e86-8c12-d192cbc8b0ae', N'd485aec9-1c44-40d7-a3a2-021e53cb2353', N'100.000000', N'900.00000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), NULL);

INSERT dbo.[purchase_items] ([id], [receipt_id], [ingredient_id], [qty], [unit_cost], [created_at], [updated_at], [ingredient_name_snapshot]) VALUES (N'271606a7-9657-46ee-ae3e-3bee8e81fbc2', N'45543b97-0c19-4e86-8c12-d192cbc8b0ae', N'e6a5f57c-0767-433f-8e74-28d343e03755', N'100.000000', N'180.00000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), NULL);

INSERT dbo.[purchase_items] ([id], [receipt_id], [ingredient_id], [qty], [unit_cost], [created_at], [updated_at], [ingredient_name_snapshot]) VALUES (N'3112afd4-f9e4-4bba-818a-f5c12c6d5143', N'45543b97-0c19-4e86-8c12-d192cbc8b0ae', N'812c2548-1b15-4735-a50d-9725908d7009', N'1000.000000', N'115.00000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), NULL);

INSERT dbo.[purchase_items] ([id], [receipt_id], [ingredient_id], [qty], [unit_cost], [created_at], [updated_at], [ingredient_name_snapshot]) VALUES (N'3c336f8b-0bfc-400b-a39c-9b5a65364a4c', N'45543b97-0c19-4e86-8c12-d192cbc8b0ae', N'eba31f0e-ed7c-4c5e-8581-9356a8083208', N'1000.000000', N'45.00000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), NULL);

INSERT dbo.[purchase_items] ([id], [receipt_id], [ingredient_id], [qty], [unit_cost], [created_at], [updated_at], [ingredient_name_snapshot]) VALUES (N'21822b74-9d7e-4ca7-b3d0-c28934c726ae', N'45543b97-0c19-4e86-8c12-d192cbc8b0ae', N'755aff0b-12cf-431e-b1d4-0dcf0af84ac6', N'250.000000', N'35.00000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), NULL);

INSERT dbo.[purchase_items] ([id], [receipt_id], [ingredient_id], [qty], [unit_cost], [created_at], [updated_at], [ingredient_name_snapshot]) VALUES (N'5fd8d89b-0c58-447d-8423-c4171406ecdf', N'45543b97-0c19-4e86-8c12-d192cbc8b0ae', N'210ffa0d-6061-46b3-a362-88e48efcde7b', N'4000.000000', N'1.00000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), NULL);

INSERT dbo.[purchase_items] ([id], [receipt_id], [ingredient_id], [qty], [unit_cost], [created_at], [updated_at], [ingredient_name_snapshot]) VALUES (N'0a79753a-cd1b-48d6-b63a-c862dfc41337', N'45543b97-0c19-4e86-8c12-d192cbc8b0ae', N'b5170f14-52c2-493f-85c6-cdee851c1aef', N'1200.000000', N'65.00000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), NULL);

INSERT dbo.[purchase_items] ([id], [receipt_id], [ingredient_id], [qty], [unit_cost], [created_at], [updated_at], [ingredient_name_snapshot]) VALUES (N'e34e93b0-6b68-424a-80fc-3c0880d6e8a3', N'45543b97-0c19-4e86-8c12-d192cbc8b0ae', N'1271ed60-da8f-4899-a41f-81110934d5cf', N'1000.000000', N'75.00000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), NULL);

INSERT dbo.[purchase_items] ([id], [receipt_id], [ingredient_id], [qty], [unit_cost], [created_at], [updated_at], [ingredient_name_snapshot]) VALUES (N'e53ef79b-7104-4e06-b269-79e31224dfa9', N'45543b97-0c19-4e86-8c12-d192cbc8b0ae', N'f66de9b8-51bf-42b6-afd7-30d36e98e017', N'1000.000000', N'100.00000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), NULL);

INSERT dbo.[purchase_receipts] ([id], [code], [supplier_id], [status], [posted_at], [total], [actor_id], [created_at], [updated_at], [draft_revision], [posted_by], [supplier_name_snapshot]) VALUES (N'96a1b28e-dac3-40a5-954e-e5f2c608537e', N'DEMO-OPENING', N'e27febc4-b877-41ee-8649-18f1da29237f', N'POSTED', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), N'560000', NULL, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), NULL, NULL, NULL);

INSERT dbo.[purchase_receipts] ([id], [code], [supplier_id], [status], [posted_at], [total], [actor_id], [created_at], [updated_at], [draft_revision], [posted_by], [supplier_name_snapshot]) VALUES (N'45543b97-0c19-4e86-8c12-d192cbc8b0ae', N'DEMO61-RESTOCK', N'e27febc4-b877-41ee-8649-18f1da29237f', N'POSTED', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), N'653750', NULL, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), NULL, NULL, NULL);

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'a7f5eaa6-d1a1-45ba-91b5-c3175fbd7ed0', N'b2872ee9-cf8e-4cf1-ab22-691e46987331', N'25.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'a7f5eaa6-d1a1-45ba-91b5-c3175fbd7ed0', N'dbd4fa29-c967-4b97-9f56-2bafd533436e', N'30.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'a7f5eaa6-d1a1-45ba-91b5-c3175fbd7ed0', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'150.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'a7f5eaa6-d1a1-45ba-91b5-c3175fbd7ed0', N'adffb418-fa8e-4b71-888b-fffad51ced90', N'1.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'a7f5eaa6-d1a1-45ba-91b5-c3175fbd7ed0', N'6d4dbcb5-82dc-4e84-b8aa-4cd7a6a0f0c0', N'1.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'2fbbc8b3-908a-488f-bc9a-5cf12d44b60a', N'b2872ee9-cf8e-4cf1-ab22-691e46987331', N'25.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'2fbbc8b3-908a-488f-bc9a-5cf12d44b60a', N'dbd4fa29-c967-4b97-9f56-2bafd533436e', N'30.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'2fbbc8b3-908a-488f-bc9a-5cf12d44b60a', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'150.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'2fbbc8b3-908a-488f-bc9a-5cf12d44b60a', N'adffb418-fa8e-4b71-888b-fffad51ced90', N'1.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'2fbbc8b3-908a-488f-bc9a-5cf12d44b60a', N'6d4dbcb5-82dc-4e84-b8aa-4cd7a6a0f0c0', N'1.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'2fbbc8b3-908a-488f-bc9a-5cf12d44b60a', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'5.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'2fbbc8b3-908a-488f-bc9a-5cf12d44b60a', N'210ffa0d-6061-46b3-a362-88e48efcde7b', N'55.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'fe2bd329-34ea-4aac-8ad5-d981e417e8a5', N'b2872ee9-cf8e-4cf1-ab22-691e46987331', N'31.250000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'fe2bd329-34ea-4aac-8ad5-d981e417e8a5', N'dbd4fa29-c967-4b97-9f56-2bafd533436e', N'37.500000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'fe2bd329-34ea-4aac-8ad5-d981e417e8a5', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'180.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'fe2bd329-34ea-4aac-8ad5-d981e417e8a5', N'adffb418-fa8e-4b71-888b-fffad51ced90', N'1.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'fe2bd329-34ea-4aac-8ad5-d981e417e8a5', N'6d4dbcb5-82dc-4e84-b8aa-4cd7a6a0f0c0', N'1.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'fe2bd329-34ea-4aac-8ad5-d981e417e8a5', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'6.250000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'fe2bd329-34ea-4aac-8ad5-d981e417e8a5', N'210ffa0d-6061-46b3-a362-88e48efcde7b', N'68.750000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'3a934d09-b5f7-4b2c-be75-ad3dc4856724', N'b2872ee9-cf8e-4cf1-ab22-691e46987331', N'37.500000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'3a934d09-b5f7-4b2c-be75-ad3dc4856724', N'dbd4fa29-c967-4b97-9f56-2bafd533436e', N'45.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'3a934d09-b5f7-4b2c-be75-ad3dc4856724', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'210.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'3a934d09-b5f7-4b2c-be75-ad3dc4856724', N'adffb418-fa8e-4b71-888b-fffad51ced90', N'1.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'3a934d09-b5f7-4b2c-be75-ad3dc4856724', N'6d4dbcb5-82dc-4e84-b8aa-4cd7a6a0f0c0', N'1.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'3a934d09-b5f7-4b2c-be75-ad3dc4856724', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'7.500000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'3a934d09-b5f7-4b2c-be75-ad3dc4856724', N'210ffa0d-6061-46b3-a362-88e48efcde7b', N'82.500000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'1ed6a441-0bf8-46ad-ab4a-0a42e44dbd9d', N'b2872ee9-cf8e-4cf1-ab22-691e46987331', N'12.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'1ed6a441-0bf8-46ad-ab4a-0a42e44dbd9d', N'dbd4fa29-c967-4b97-9f56-2bafd533436e', N'25.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'1ed6a441-0bf8-46ad-ab4a-0a42e44dbd9d', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'150.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'1ed6a441-0bf8-46ad-ab4a-0a42e44dbd9d', N'adffb418-fa8e-4b71-888b-fffad51ced90', N'1.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'1ed6a441-0bf8-46ad-ab4a-0a42e44dbd9d', N'6d4dbcb5-82dc-4e84-b8aa-4cd7a6a0f0c0', N'1.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'1ed6a441-0bf8-46ad-ab4a-0a42e44dbd9d', N'61491af0-b9c8-456b-a74a-5d4b7e85f667', N'110.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'1ed6a441-0bf8-46ad-ab4a-0a42e44dbd9d', N'210ffa0d-6061-46b3-a362-88e48efcde7b', N'30.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'c1c1a662-3117-4818-8bb8-d1bb9edbcd70', N'b2872ee9-cf8e-4cf1-ab22-691e46987331', N'15.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'c1c1a662-3117-4818-8bb8-d1bb9edbcd70', N'dbd4fa29-c967-4b97-9f56-2bafd533436e', N'31.250000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'c1c1a662-3117-4818-8bb8-d1bb9edbcd70', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'180.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'c1c1a662-3117-4818-8bb8-d1bb9edbcd70', N'adffb418-fa8e-4b71-888b-fffad51ced90', N'1.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'c1c1a662-3117-4818-8bb8-d1bb9edbcd70', N'6d4dbcb5-82dc-4e84-b8aa-4cd7a6a0f0c0', N'1.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'c1c1a662-3117-4818-8bb8-d1bb9edbcd70', N'61491af0-b9c8-456b-a74a-5d4b7e85f667', N'137.500000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'c1c1a662-3117-4818-8bb8-d1bb9edbcd70', N'210ffa0d-6061-46b3-a362-88e48efcde7b', N'37.500000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'8ddb9045-6f7c-4baf-8f72-1faf4108993d', N'b2872ee9-cf8e-4cf1-ab22-691e46987331', N'18.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'8ddb9045-6f7c-4baf-8f72-1faf4108993d', N'dbd4fa29-c967-4b97-9f56-2bafd533436e', N'37.500000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'8ddb9045-6f7c-4baf-8f72-1faf4108993d', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'210.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'8ddb9045-6f7c-4baf-8f72-1faf4108993d', N'adffb418-fa8e-4b71-888b-fffad51ced90', N'1.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'8ddb9045-6f7c-4baf-8f72-1faf4108993d', N'6d4dbcb5-82dc-4e84-b8aa-4cd7a6a0f0c0', N'1.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'8ddb9045-6f7c-4baf-8f72-1faf4108993d', N'61491af0-b9c8-456b-a74a-5d4b7e85f667', N'165.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'8ddb9045-6f7c-4baf-8f72-1faf4108993d', N'210ffa0d-6061-46b3-a362-88e48efcde7b', N'45.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'b08a235d-2814-4900-8ffc-e6731502f340', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'150.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'b08a235d-2814-4900-8ffc-e6731502f340', N'adffb418-fa8e-4b71-888b-fffad51ced90', N'1.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'b08a235d-2814-4900-8ffc-e6731502f340', N'6d4dbcb5-82dc-4e84-b8aa-4cd7a6a0f0c0', N'1.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'b08a235d-2814-4900-8ffc-e6731502f340', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'12.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'b08a235d-2814-4900-8ffc-e6731502f340', N'61491af0-b9c8-456b-a74a-5d4b7e85f667', N'140.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'b08a235d-2814-4900-8ffc-e6731502f340', N'd485aec9-1c44-40d7-a3a2-021e53cb2353', N'3.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'b08a235d-2814-4900-8ffc-e6731502f340', N'210ffa0d-6061-46b3-a362-88e48efcde7b', N'35.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'e35407c3-c723-477b-b457-588739499118', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'180.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'e35407c3-c723-477b-b457-588739499118', N'adffb418-fa8e-4b71-888b-fffad51ced90', N'1.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'e35407c3-c723-477b-b457-588739499118', N'6d4dbcb5-82dc-4e84-b8aa-4cd7a6a0f0c0', N'1.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'e35407c3-c723-477b-b457-588739499118', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'15.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'e35407c3-c723-477b-b457-588739499118', N'61491af0-b9c8-456b-a74a-5d4b7e85f667', N'175.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'e35407c3-c723-477b-b457-588739499118', N'd485aec9-1c44-40d7-a3a2-021e53cb2353', N'3.750000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'e35407c3-c723-477b-b457-588739499118', N'210ffa0d-6061-46b3-a362-88e48efcde7b', N'43.750000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'a0bc5f37-bb2d-4c89-a2d9-f03e4a32977a', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'210.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'a0bc5f37-bb2d-4c89-a2d9-f03e4a32977a', N'adffb418-fa8e-4b71-888b-fffad51ced90', N'1.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'a0bc5f37-bb2d-4c89-a2d9-f03e4a32977a', N'6d4dbcb5-82dc-4e84-b8aa-4cd7a6a0f0c0', N'1.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'a0bc5f37-bb2d-4c89-a2d9-f03e4a32977a', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'18.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'a0bc5f37-bb2d-4c89-a2d9-f03e4a32977a', N'61491af0-b9c8-456b-a74a-5d4b7e85f667', N'210.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'a0bc5f37-bb2d-4c89-a2d9-f03e4a32977a', N'd485aec9-1c44-40d7-a3a2-021e53cb2353', N'4.500000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'a0bc5f37-bb2d-4c89-a2d9-f03e4a32977a', N'210ffa0d-6061-46b3-a362-88e48efcde7b', N'52.500000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'3002d950-4e50-43ad-ad7f-758a207e1bc2', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'150.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'3002d950-4e50-43ad-ad7f-758a207e1bc2', N'adffb418-fa8e-4b71-888b-fffad51ced90', N'1.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'3002d950-4e50-43ad-ad7f-758a207e1bc2', N'6d4dbcb5-82dc-4e84-b8aa-4cd7a6a0f0c0', N'1.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'3002d950-4e50-43ad-ad7f-758a207e1bc2', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'16.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'3002d950-4e50-43ad-ad7f-758a207e1bc2', N'e6a5f57c-0767-433f-8e74-28d343e03755', N'4.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'3002d950-4e50-43ad-ad7f-758a207e1bc2', N'812c2548-1b15-4735-a50d-9725908d7009', N'45.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'3002d950-4e50-43ad-ad7f-758a207e1bc2', N'eba31f0e-ed7c-4c5e-8581-9356a8083208', N'35.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'3002d950-4e50-43ad-ad7f-758a207e1bc2', N'755aff0b-12cf-431e-b1d4-0dcf0af84ac6', N'8.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'3002d950-4e50-43ad-ad7f-758a207e1bc2', N'210ffa0d-6061-46b3-a362-88e48efcde7b', N'130.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'de8899d4-2582-4fb3-bb7d-bff54f08712f', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'180.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'de8899d4-2582-4fb3-bb7d-bff54f08712f', N'adffb418-fa8e-4b71-888b-fffad51ced90', N'1.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'de8899d4-2582-4fb3-bb7d-bff54f08712f', N'6d4dbcb5-82dc-4e84-b8aa-4cd7a6a0f0c0', N'1.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'de8899d4-2582-4fb3-bb7d-bff54f08712f', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'20.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'de8899d4-2582-4fb3-bb7d-bff54f08712f', N'e6a5f57c-0767-433f-8e74-28d343e03755', N'5.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'de8899d4-2582-4fb3-bb7d-bff54f08712f', N'812c2548-1b15-4735-a50d-9725908d7009', N'56.250000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'de8899d4-2582-4fb3-bb7d-bff54f08712f', N'eba31f0e-ed7c-4c5e-8581-9356a8083208', N'43.750000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'de8899d4-2582-4fb3-bb7d-bff54f08712f', N'755aff0b-12cf-431e-b1d4-0dcf0af84ac6', N'10.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'de8899d4-2582-4fb3-bb7d-bff54f08712f', N'210ffa0d-6061-46b3-a362-88e48efcde7b', N'162.500000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'd760961a-fcb7-4205-ad57-68fe224c9a5a', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'210.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'd760961a-fcb7-4205-ad57-68fe224c9a5a', N'adffb418-fa8e-4b71-888b-fffad51ced90', N'1.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'd760961a-fcb7-4205-ad57-68fe224c9a5a', N'6d4dbcb5-82dc-4e84-b8aa-4cd7a6a0f0c0', N'1.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'd760961a-fcb7-4205-ad57-68fe224c9a5a', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'24.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'd760961a-fcb7-4205-ad57-68fe224c9a5a', N'e6a5f57c-0767-433f-8e74-28d343e03755', N'6.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'd760961a-fcb7-4205-ad57-68fe224c9a5a', N'812c2548-1b15-4735-a50d-9725908d7009', N'67.500000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'd760961a-fcb7-4205-ad57-68fe224c9a5a', N'eba31f0e-ed7c-4c5e-8581-9356a8083208', N'52.500000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'd760961a-fcb7-4205-ad57-68fe224c9a5a', N'755aff0b-12cf-431e-b1d4-0dcf0af84ac6', N'12.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipe_items] ([recipe_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'd760961a-fcb7-4205-ad57-68fe224c9a5a', N'210ffa0d-6061-46b3-a362-88e48efcde7b', N'195.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipes] ([id], [product_id], [variant_id], [version], [active], [created_at], [updated_at]) VALUES (N'a7f5eaa6-d1a1-45ba-91b5-c3175fbd7ed0', N'baffe86f-d161-415c-9d64-59f66504dadb', NULL, N'1', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[recipes] ([id], [product_id], [variant_id], [version], [active], [created_at], [updated_at]) VALUES (N'2fbbc8b3-908a-488f-bc9a-5cf12d44b60a', N'baffe86f-d161-415c-9d64-59f66504dadb', N'ba2f2c57-40a7-423f-9a79-d2c7d228207a', N'1', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipes] ([id], [product_id], [variant_id], [version], [active], [created_at], [updated_at]) VALUES (N'fe2bd329-34ea-4aac-8ad5-d981e417e8a5', N'baffe86f-d161-415c-9d64-59f66504dadb', N'cc74e7c2-2106-4d02-8c30-bde0a748a838', N'1', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipes] ([id], [product_id], [variant_id], [version], [active], [created_at], [updated_at]) VALUES (N'3a934d09-b5f7-4b2c-be75-ad3dc4856724', N'baffe86f-d161-415c-9d64-59f66504dadb', N'abffde9e-cab3-40d2-9db0-f1b2d01bf218', N'1', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipes] ([id], [product_id], [variant_id], [version], [active], [created_at], [updated_at]) VALUES (N'1ed6a441-0bf8-46ad-ab4a-0a42e44dbd9d', N'89c9fc53-122d-464f-b8a2-076cee45f629', N'cfb560d8-6146-4946-8c0f-41e77acd1c7e', N'1', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipes] ([id], [product_id], [variant_id], [version], [active], [created_at], [updated_at]) VALUES (N'c1c1a662-3117-4818-8bb8-d1bb9edbcd70', N'89c9fc53-122d-464f-b8a2-076cee45f629', N'18af22a5-1af4-4b50-ba69-d85e46123620', N'1', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipes] ([id], [product_id], [variant_id], [version], [active], [created_at], [updated_at]) VALUES (N'8ddb9045-6f7c-4baf-8f72-1faf4108993d', N'89c9fc53-122d-464f-b8a2-076cee45f629', N'c2e9169b-054c-483d-adfb-c053cf91f1a9', N'1', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipes] ([id], [product_id], [variant_id], [version], [active], [created_at], [updated_at]) VALUES (N'b08a235d-2814-4900-8ffc-e6731502f340', N'08de2fe5-4b80-4a45-975d-955a8c5bc22d', N'fd3fe9d6-85fa-4ee0-adb7-515d71f49b46', N'1', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipes] ([id], [product_id], [variant_id], [version], [active], [created_at], [updated_at]) VALUES (N'e35407c3-c723-477b-b457-588739499118', N'08de2fe5-4b80-4a45-975d-955a8c5bc22d', N'3be6e03f-0faf-489e-89bd-29fa281ca240', N'1', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipes] ([id], [product_id], [variant_id], [version], [active], [created_at], [updated_at]) VALUES (N'a0bc5f37-bb2d-4c89-a2d9-f03e4a32977a', N'08de2fe5-4b80-4a45-975d-955a8c5bc22d', N'5a8e6687-9e02-4ba5-887e-5169f5aafce6', N'1', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipes] ([id], [product_id], [variant_id], [version], [active], [created_at], [updated_at]) VALUES (N'3002d950-4e50-43ad-ad7f-758a207e1bc2', N'624bf36a-1f5c-474e-aa74-74b5757c8d60', N'b5883c1e-8618-46c1-87f6-a0b5579ffa6a', N'1', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipes] ([id], [product_id], [variant_id], [version], [active], [created_at], [updated_at]) VALUES (N'de8899d4-2582-4fb3-bb7d-bff54f08712f', N'624bf36a-1f5c-474e-aa74-74b5757c8d60', N'cde1b03a-2ea7-48ad-9be9-7dae9e2650e6', N'1', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[recipes] ([id], [product_id], [variant_id], [version], [active], [created_at], [updated_at]) VALUES (N'd760961a-fcb7-4205-ad57-68fe224c9a5a', N'624bf36a-1f5c-474e-aa74-74b5757c8d60', N'2c95c0f8-efe4-4077-9106-1fa315bc1a0c', N'1', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[stock_movements] ([id], [ingredient_id], [type], [qty_signed], [unit_cost_snapshot], [order_id], [receipt_id], [event_key], [posted_at], [actor_id], [reason], [created_at], [updated_at]) VALUES (N'7dc58358-dde1-43ac-8409-b4e9a3d2a7fa', N'b2872ee9-cf8e-4cf1-ab22-691e46987331', N'IN', N'1000.000000', N'200.00000000', NULL, N'96a1b28e-dac3-40a5-954e-e5f2c608537e', N'demo-opening:b2872ee9-cf8e-4cf1-ab22-691e46987331', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), NULL, NULL, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[stock_movements] ([id], [ingredient_id], [type], [qty_signed], [unit_cost_snapshot], [order_id], [receipt_id], [event_key], [posted_at], [actor_id], [reason], [created_at], [updated_at]) VALUES (N'7942fb45-aa79-40df-a5a5-70cc9064ed5c', N'dbd4fa29-c967-4b97-9f56-2bafd533436e', N'IN', N'1000.000000', N'100.00000000', NULL, N'96a1b28e-dac3-40a5-954e-e5f2c608537e', N'demo-opening:dbd4fa29-c967-4b97-9f56-2bafd533436e', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), NULL, NULL, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[stock_movements] ([id], [ingredient_id], [type], [qty_signed], [unit_cost_snapshot], [order_id], [receipt_id], [event_key], [posted_at], [actor_id], [reason], [created_at], [updated_at]) VALUES (N'a55844ac-fbc1-4189-8916-269320206829', N'86204bf9-03b0-45ad-9f5e-ca63052d87b8', N'IN', N'3000.000000', N'3.33333333', NULL, N'96a1b28e-dac3-40a5-954e-e5f2c608537e', N'demo-opening:86204bf9-03b0-45ad-9f5e-ca63052d87b8', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), NULL, NULL, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[stock_movements] ([id], [ingredient_id], [type], [qty_signed], [unit_cost_snapshot], [order_id], [receipt_id], [event_key], [posted_at], [actor_id], [reason], [created_at], [updated_at]) VALUES (N'd06772a5-5f99-44f4-a3c7-48303dca9e21', N'adffb418-fa8e-4b71-888b-fffad51ced90', N'IN', N'100.000000', N'2000.00000000', NULL, N'96a1b28e-dac3-40a5-954e-e5f2c608537e', N'demo-opening:adffb418-fa8e-4b71-888b-fffad51ced90', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), NULL, NULL, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[stock_movements] ([id], [ingredient_id], [type], [qty_signed], [unit_cost_snapshot], [order_id], [receipt_id], [event_key], [posted_at], [actor_id], [reason], [created_at], [updated_at]) VALUES (N'6c1e946a-9f0a-4220-ab29-0a550288e3c6', N'6d4dbcb5-82dc-4e84-b8aa-4cd7a6a0f0c0', N'IN', N'100.000000', N'500.00000000', NULL, N'96a1b28e-dac3-40a5-954e-e5f2c608537e', N'demo-opening:6d4dbcb5-82dc-4e84-b8aa-4cd7a6a0f0c0', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), NULL, NULL, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[stock_movements] ([id], [ingredient_id], [type], [qty_signed], [unit_cost_snapshot], [order_id], [receipt_id], [event_key], [posted_at], [actor_id], [reason], [created_at], [updated_at]) VALUES (N'f4583f55-e1af-4cf7-96f8-fcbf2edf7682', N'f41909a0-506a-451f-a3e8-1d17b6ca5c6d', N'IN', N'1000.000000', N'30.00000000', NULL, N'45543b97-0c19-4e86-8c12-d192cbc8b0ae', N'demo61-restock:f41909a0-506a-451f-a3e8-1d17b6ca5c6d', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), NULL, N'Nhập kho minh họa Phase 6.1', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127));

INSERT dbo.[stock_movements] ([id], [ingredient_id], [type], [qty_signed], [unit_cost_snapshot], [order_id], [receipt_id], [event_key], [posted_at], [actor_id], [reason], [created_at], [updated_at]) VALUES (N'8d7cacce-1c40-4335-a4cf-85b01ef133bf', N'61491af0-b9c8-456b-a74a-5d4b7e85f667', N'IN', N'2500.000000', N'36.00000000', NULL, N'45543b97-0c19-4e86-8c12-d192cbc8b0ae', N'demo61-restock:61491af0-b9c8-456b-a74a-5d4b7e85f667', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), NULL, N'Nhập kho minh họa Phase 6.1', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127));

INSERT dbo.[stock_movements] ([id], [ingredient_id], [type], [qty_signed], [unit_cost_snapshot], [order_id], [receipt_id], [event_key], [posted_at], [actor_id], [reason], [created_at], [updated_at]) VALUES (N'e5728d40-2a09-404f-b45a-c67324e0992f', N'd485aec9-1c44-40d7-a3a2-021e53cb2353', N'IN', N'100.000000', N'900.00000000', NULL, N'45543b97-0c19-4e86-8c12-d192cbc8b0ae', N'demo61-restock:d485aec9-1c44-40d7-a3a2-021e53cb2353', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), NULL, N'Nhập kho minh họa Phase 6.1', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127));

INSERT dbo.[stock_movements] ([id], [ingredient_id], [type], [qty_signed], [unit_cost_snapshot], [order_id], [receipt_id], [event_key], [posted_at], [actor_id], [reason], [created_at], [updated_at]) VALUES (N'eddb1fa1-a35e-4375-b667-7c91bf011ad6', N'e6a5f57c-0767-433f-8e74-28d343e03755', N'IN', N'100.000000', N'180.00000000', NULL, N'45543b97-0c19-4e86-8c12-d192cbc8b0ae', N'demo61-restock:e6a5f57c-0767-433f-8e74-28d343e03755', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), NULL, N'Nhập kho minh họa Phase 6.1', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127));

INSERT dbo.[stock_movements] ([id], [ingredient_id], [type], [qty_signed], [unit_cost_snapshot], [order_id], [receipt_id], [event_key], [posted_at], [actor_id], [reason], [created_at], [updated_at]) VALUES (N'6d4198b9-5c81-4adb-b9d2-c3a2a084607c', N'812c2548-1b15-4735-a50d-9725908d7009', N'IN', N'1000.000000', N'115.00000000', NULL, N'45543b97-0c19-4e86-8c12-d192cbc8b0ae', N'demo61-restock:812c2548-1b15-4735-a50d-9725908d7009', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), NULL, N'Nhập kho minh họa Phase 6.1', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127));

INSERT dbo.[stock_movements] ([id], [ingredient_id], [type], [qty_signed], [unit_cost_snapshot], [order_id], [receipt_id], [event_key], [posted_at], [actor_id], [reason], [created_at], [updated_at]) VALUES (N'2c8790f7-71de-4729-9613-a6a2294306b1', N'eba31f0e-ed7c-4c5e-8581-9356a8083208', N'IN', N'1000.000000', N'45.00000000', NULL, N'45543b97-0c19-4e86-8c12-d192cbc8b0ae', N'demo61-restock:eba31f0e-ed7c-4c5e-8581-9356a8083208', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), NULL, N'Nhập kho minh họa Phase 6.1', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127));

INSERT dbo.[stock_movements] ([id], [ingredient_id], [type], [qty_signed], [unit_cost_snapshot], [order_id], [receipt_id], [event_key], [posted_at], [actor_id], [reason], [created_at], [updated_at]) VALUES (N'a80a1aac-d0dd-4907-929e-868ff619b397', N'755aff0b-12cf-431e-b1d4-0dcf0af84ac6', N'IN', N'250.000000', N'35.00000000', NULL, N'45543b97-0c19-4e86-8c12-d192cbc8b0ae', N'demo61-restock:755aff0b-12cf-431e-b1d4-0dcf0af84ac6', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), NULL, N'Nhập kho minh họa Phase 6.1', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127));

INSERT dbo.[stock_movements] ([id], [ingredient_id], [type], [qty_signed], [unit_cost_snapshot], [order_id], [receipt_id], [event_key], [posted_at], [actor_id], [reason], [created_at], [updated_at]) VALUES (N'a4acde31-f58e-4ae6-9ab5-bd323697cb3a', N'210ffa0d-6061-46b3-a362-88e48efcde7b', N'IN', N'4000.000000', N'1.00000000', NULL, N'45543b97-0c19-4e86-8c12-d192cbc8b0ae', N'demo61-restock:210ffa0d-6061-46b3-a362-88e48efcde7b', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), NULL, N'Nhập kho minh họa Phase 6.1', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127));

INSERT dbo.[stock_movements] ([id], [ingredient_id], [type], [qty_signed], [unit_cost_snapshot], [order_id], [receipt_id], [event_key], [posted_at], [actor_id], [reason], [created_at], [updated_at]) VALUES (N'7df0dfbd-3a5a-4d9c-bf07-e5a3c9179301', N'b5170f14-52c2-493f-85c6-cdee851c1aef', N'IN', N'1200.000000', N'65.00000000', NULL, N'45543b97-0c19-4e86-8c12-d192cbc8b0ae', N'demo61-restock:b5170f14-52c2-493f-85c6-cdee851c1aef', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), NULL, N'Nhập kho minh họa Phase 6.1', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127));

INSERT dbo.[stock_movements] ([id], [ingredient_id], [type], [qty_signed], [unit_cost_snapshot], [order_id], [receipt_id], [event_key], [posted_at], [actor_id], [reason], [created_at], [updated_at]) VALUES (N'996bd4a4-9423-4ffa-94a6-5ac04beae37d', N'1271ed60-da8f-4899-a41f-81110934d5cf', N'IN', N'1000.000000', N'75.00000000', NULL, N'45543b97-0c19-4e86-8c12-d192cbc8b0ae', N'demo61-restock:1271ed60-da8f-4899-a41f-81110934d5cf', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), NULL, N'Nhập kho minh họa Phase 6.1', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127));

INSERT dbo.[stock_movements] ([id], [ingredient_id], [type], [qty_signed], [unit_cost_snapshot], [order_id], [receipt_id], [event_key], [posted_at], [actor_id], [reason], [created_at], [updated_at]) VALUES (N'6572addd-ac41-40ae-afda-9dbe161fe2a2', N'f66de9b8-51bf-42b6-afd7-30d36e98e017', N'IN', N'1000.000000', N'100.00000000', NULL, N'45543b97-0c19-4e86-8c12-d192cbc8b0ae', N'demo61-restock:f66de9b8-51bf-42b6-afd7-30d36e98e017', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), NULL, N'Nhập kho minh họa Phase 6.1', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.823+00:00', 127));

INSERT dbo.[suppliers] ([id], [code], [name], [phone], [address], [active], [created_at], [updated_at]) VALUES (N'e27febc4-b877-41ee-8649-18f1da29237f', N'DEMO-NCC', N'Nhà cung cấp mẫu', NULL, NULL, 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.767+00:00', 127));

INSERT dbo.[topping_recipe_items] ([topping_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'72de60cc-fafc-4f36-ab5a-277f7e56f661', N'b5170f14-52c2-493f-85c6-cdee851c1aef', N'30.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[topping_recipe_items] ([topping_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'e5e07d31-02ec-44bd-99dc-b54bd598334b', N'1271ed60-da8f-4899-a41f-81110934d5cf', N'25.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[topping_recipe_items] ([topping_id], [ingredient_id], [quantity], [created_at], [updated_at]) VALUES (N'6ed676b6-d907-4989-b851-4e54ae224217', N'f66de9b8-51bf-42b6-afd7-30d36e98e017', N'25.000000', CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[toppings] ([id], [name], [price], [active], [created_at], [updated_at]) VALUES (N'72de60cc-fafc-4f36-ab5a-277f7e56f661', N'Trân châu', N'5000', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[toppings] ([id], [name], [price], [active], [created_at], [updated_at]) VALUES (N'e5e07d31-02ec-44bd-99dc-b54bd598334b', N'Thạch cà phê', N'5000', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

INSERT dbo.[toppings] ([id], [name], [price], [active], [created_at], [updated_at]) VALUES (N'6ed676b6-d907-4989-b851-4e54ae224217', N'Kem sữa', N'10000', 1, CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127), CONVERT(datetimeoffset(6), N'2026-12-03T11:06:07.787+00:00', 127));

ALTER TABLE dbo.[recipe_customizations] WITH CHECK ADD CONSTRAINT [recipe_customizations_recipe_id_ingredient_id_fkey] FOREIGN KEY ([recipe_id], [ingredient_id]) REFERENCES dbo.[recipe_items] ([recipe_id], [ingredient_id]);

ALTER TABLE dbo.[accounting_events] WITH CHECK ADD CONSTRAINT [accounting_events_adjustment_id_fkey] FOREIGN KEY ([adjustment_id]) REFERENCES dbo.[invoice_adjustments] ([id]);

ALTER TABLE dbo.[accounting_events] WITH CHECK ADD CONSTRAINT [accounting_events_expense_id_fkey] FOREIGN KEY ([expense_id]) REFERENCES dbo.[expenses] ([id]);

ALTER TABLE dbo.[accounting_events] WITH CHECK ADD CONSTRAINT [accounting_events_order_id_fkey] FOREIGN KEY ([order_id]) REFERENCES dbo.[orders] ([id]);

ALTER TABLE dbo.[audit_logs] WITH CHECK ADD CONSTRAINT [audit_logs_actor_id_fkey] FOREIGN KEY ([actor_id]) REFERENCES dbo.[profiles] ([id]);

ALTER TABLE dbo.[cash_vouchers] WITH CHECK ADD CONSTRAINT [cash_vouchers_actor_id_fkey] FOREIGN KEY ([actor_id]) REFERENCES dbo.[profiles] ([id]);

ALTER TABLE dbo.[cash_vouchers] WITH CHECK ADD CONSTRAINT [cash_vouchers_expense_id_fkey] FOREIGN KEY ([expense_id]) REFERENCES dbo.[expenses] ([id]);

ALTER TABLE dbo.[cash_vouchers] WITH CHECK ADD CONSTRAINT [cash_vouchers_payment_id_fkey] FOREIGN KEY ([payment_id]) REFERENCES dbo.[payments] ([id]);

ALTER TABLE dbo.[cash_vouchers] WITH CHECK ADD CONSTRAINT [cash_vouchers_receipt_id_fkey] FOREIGN KEY ([receipt_id]) REFERENCES dbo.[purchase_receipts] ([id]);

ALTER TABLE dbo.[expenses] WITH CHECK ADD CONSTRAINT [expenses_actor_id_fkey] FOREIGN KEY ([actor_id]) REFERENCES dbo.[profiles] ([id]);

ALTER TABLE dbo.[invoice_adjustments] WITH CHECK ADD CONSTRAINT [invoice_adjustments_invoice_id_fkey] FOREIGN KEY ([invoice_id]) REFERENCES dbo.[invoices] ([id]);

ALTER TABLE dbo.[invoice_adjustments] WITH CHECK ADD CONSTRAINT [invoice_adjustments_payment_id_fkey] FOREIGN KEY ([payment_id]) REFERENCES dbo.[payments] ([id]);

ALTER TABLE dbo.[invoices] WITH CHECK ADD CONSTRAINT [invoices_order_id_fkey] FOREIGN KEY ([order_id]) REFERENCES dbo.[orders] ([id]);

ALTER TABLE dbo.[order_item_toppings] WITH CHECK ADD CONSTRAINT [order_item_toppings_order_item_id_fkey] FOREIGN KEY ([order_item_id]) REFERENCES dbo.[order_items] ([id]);

ALTER TABLE dbo.[order_item_toppings] WITH CHECK ADD CONSTRAINT [order_item_toppings_topping_id_fkey] FOREIGN KEY ([topping_id]) REFERENCES dbo.[toppings] ([id]);

ALTER TABLE dbo.[order_items] WITH CHECK ADD CONSTRAINT [order_items_order_id_fkey] FOREIGN KEY ([order_id]) REFERENCES dbo.[orders] ([id]);

ALTER TABLE dbo.[order_items] WITH CHECK ADD CONSTRAINT [order_items_product_id_fkey] FOREIGN KEY ([product_id]) REFERENCES dbo.[products] ([id]);

ALTER TABLE dbo.[order_recipe_snapshots] WITH CHECK ADD CONSTRAINT [order_recipe_snapshots_ingredient_id_fkey] FOREIGN KEY ([ingredient_id]) REFERENCES dbo.[ingredients] ([id]);

ALTER TABLE dbo.[order_recipe_snapshots] WITH CHECK ADD CONSTRAINT [order_recipe_snapshots_order_item_id_fkey] FOREIGN KEY ([order_item_id]) REFERENCES dbo.[order_items] ([id]);

ALTER TABLE dbo.[orders] WITH CHECK ADD CONSTRAINT [orders_actor_id_fkey] FOREIGN KEY ([actor_id]) REFERENCES dbo.[profiles] ([id]);

ALTER TABLE dbo.[orders] WITH CHECK ADD CONSTRAINT [orders_session_id_table_id_fkey] FOREIGN KEY ([session_id], [table_id]) REFERENCES dbo.[table_sessions] ([id], [table_id]);

ALTER TABLE dbo.[orders] WITH CHECK ADD CONSTRAINT [orders_table_id_fkey] FOREIGN KEY ([table_id]) REFERENCES dbo.[dining_tables] ([id]);

ALTER TABLE dbo.[payments] WITH CHECK ADD CONSTRAINT [payments_actor_id_fkey] FOREIGN KEY ([actor_id]) REFERENCES dbo.[profiles] ([id]);

ALTER TABLE dbo.[payments] WITH CHECK ADD CONSTRAINT [payments_order_id_fkey] FOREIGN KEY ([order_id]) REFERENCES dbo.[orders] ([id]);

ALTER TABLE dbo.[payments] WITH CHECK ADD CONSTRAINT [payments_original_payment_id_fkey] FOREIGN KEY ([original_payment_id]) REFERENCES dbo.[payments] ([id]);

ALTER TABLE dbo.[product_toppings] WITH CHECK ADD CONSTRAINT [product_toppings_product_id_fkey] FOREIGN KEY ([product_id]) REFERENCES dbo.[products] ([id]);

ALTER TABLE dbo.[product_toppings] WITH CHECK ADD CONSTRAINT [product_toppings_topping_id_fkey] FOREIGN KEY ([topping_id]) REFERENCES dbo.[toppings] ([id]);

ALTER TABLE dbo.[product_variants] WITH CHECK ADD CONSTRAINT [product_variants_product_id_fkey] FOREIGN KEY ([product_id]) REFERENCES dbo.[products] ([id]);

ALTER TABLE dbo.[products] WITH CHECK ADD CONSTRAINT [products_category_id_fkey] FOREIGN KEY ([category_id]) REFERENCES dbo.[categories] ([id]);

ALTER TABLE dbo.[purchase_items] WITH CHECK ADD CONSTRAINT [purchase_items_ingredient_id_fkey] FOREIGN KEY ([ingredient_id]) REFERENCES dbo.[ingredients] ([id]);

ALTER TABLE dbo.[purchase_items] WITH CHECK ADD CONSTRAINT [purchase_items_receipt_id_fkey] FOREIGN KEY ([receipt_id]) REFERENCES dbo.[purchase_receipts] ([id]);

ALTER TABLE dbo.[purchase_receipts] WITH CHECK ADD CONSTRAINT [purchase_receipts_actor_id_fkey] FOREIGN KEY ([actor_id]) REFERENCES dbo.[profiles] ([id]);

ALTER TABLE dbo.[purchase_receipts] WITH CHECK ADD CONSTRAINT [purchase_receipts_posted_by_fkey] FOREIGN KEY ([posted_by]) REFERENCES dbo.[profiles] ([id]);

ALTER TABLE dbo.[purchase_receipts] WITH CHECK ADD CONSTRAINT [purchase_receipts_supplier_id_fkey] FOREIGN KEY ([supplier_id]) REFERENCES dbo.[suppliers] ([id]);

ALTER TABLE dbo.[recipe_items] WITH CHECK ADD CONSTRAINT [recipe_items_ingredient_id_fkey] FOREIGN KEY ([ingredient_id]) REFERENCES dbo.[ingredients] ([id]);

ALTER TABLE dbo.[recipe_items] WITH CHECK ADD CONSTRAINT [recipe_items_recipe_id_fkey] FOREIGN KEY ([recipe_id]) REFERENCES dbo.[recipes] ([id]);

ALTER TABLE dbo.[recipes] WITH CHECK ADD CONSTRAINT [recipes_product_id_fkey] FOREIGN KEY ([product_id]) REFERENCES dbo.[products] ([id]);

ALTER TABLE dbo.[recipes] WITH CHECK ADD CONSTRAINT [recipes_variant_id_product_id_fkey] FOREIGN KEY ([variant_id], [product_id]) REFERENCES dbo.[product_variants] ([id], [product_id]);

ALTER TABLE dbo.[reservations] WITH CHECK ADD CONSTRAINT [reservations_ingredient_id_fkey] FOREIGN KEY ([ingredient_id]) REFERENCES dbo.[ingredients] ([id]);

ALTER TABLE dbo.[reservations] WITH CHECK ADD CONSTRAINT [reservations_order_id_fkey] FOREIGN KEY ([order_id]) REFERENCES dbo.[orders] ([id]);

ALTER TABLE dbo.[stock_movements] WITH CHECK ADD CONSTRAINT [stock_movements_actor_id_fkey] FOREIGN KEY ([actor_id]) REFERENCES dbo.[profiles] ([id]);

ALTER TABLE dbo.[stock_movements] WITH CHECK ADD CONSTRAINT [stock_movements_ingredient_id_fkey] FOREIGN KEY ([ingredient_id]) REFERENCES dbo.[ingredients] ([id]);

ALTER TABLE dbo.[stock_movements] WITH CHECK ADD CONSTRAINT [stock_movements_order_id_fkey] FOREIGN KEY ([order_id]) REFERENCES dbo.[orders] ([id]);

ALTER TABLE dbo.[stock_movements] WITH CHECK ADD CONSTRAINT [stock_movements_receipt_id_fkey] FOREIGN KEY ([receipt_id]) REFERENCES dbo.[purchase_receipts] ([id]);

ALTER TABLE dbo.[table_sessions] WITH CHECK ADD CONSTRAINT [table_sessions_table_id_fkey] FOREIGN KEY ([table_id]) REFERENCES dbo.[dining_tables] ([id]);

ALTER TABLE dbo.[topping_recipe_items] WITH CHECK ADD CONSTRAINT [topping_recipe_items_ingredient_id_fkey] FOREIGN KEY ([ingredient_id]) REFERENCES dbo.[ingredients] ([id]);

ALTER TABLE dbo.[topping_recipe_items] WITH CHECK ADD CONSTRAINT [topping_recipe_items_topping_id_fkey] FOREIGN KEY ([topping_id]) REFERENCES dbo.[toppings] ([id]);

CREATE UNIQUE INDEX [cash_vouchers_payment_id_key] ON dbo.[cash_vouchers] ([payment_id]) WHERE [payment_id] IS NOT NULL;

CREATE UNIQUE INDEX one_open_session_per_table ON dbo.table_sessions(table_id) WHERE closed_at IS NULL;

CREATE UNIQUE INDEX active_recipe ON dbo.recipes(product_id,variant_id) WHERE active=1;

CREATE UNIQUE INDEX orders_qr_key ON dbo.orders(session_id,idempotency_key) WHERE source=N'QR';

CREATE UNIQUE INDEX orders_pos_key ON dbo.orders(actor_id,idempotency_key) WHERE source=N'POS';

CREATE INDEX orders_expiry ON dbo.orders(status,reservation_expires_at);

CREATE UNIQUE INDEX once_order_accounting_kind ON dbo.accounting_events(order_id,kind) WHERE order_id IS NOT NULL;

CREATE UNIQUE INDEX once_adjustment_accounting ON dbo.accounting_events(adjustment_id) WHERE adjustment_id IS NOT NULL;

CREATE UNIQUE INDEX once_expense_accounting ON dbo.accounting_events(expense_id) WHERE expense_id IS NOT NULL;

CREATE UNIQUE INDEX payment_operation_key ON dbo.payments(order_id,idempotency_key) WHERE idempotency_key IS NOT NULL;

CREATE TABLE dbo.staff_credentials (id uniqueidentifier PRIMARY KEY REFERENCES dbo.profiles(id), email nvarchar(254) NOT NULL UNIQUE, salt char(32) NOT NULL, password_hash char(128) NOT NULL);

CREATE TABLE dbo.staff_sessions (token_hash char(64) PRIMARY KEY, staff_id uniqueidentifier NOT NULL REFERENCES dbo.profiles(id), expires_at datetimeoffset(6) NOT NULL);

COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO
