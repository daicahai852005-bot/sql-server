-- Run with SQLCMD Mode and -v TargetDatabase=<current database>.
-- This script preserves table IDs, stored data and foreign keys. It must follow install-payos.sql.
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET ARITHABORT ON;
SET NUMERIC_ROUNDABORT OFF;

IF DB_NAME() <> N'$(TargetDatabase)' OR DB_ID() <= 4
    THROW 50000, 'Unexpected target database.', 1;

DECLARE @tables table (oldName sysname PRIMARY KEY, newName sysname UNIQUE NOT NULL);
INSERT @tables VALUES
  (N'accounting_events', N'butToanKeToan'),
  (N'audit_logs', N'nhatKyThaoTac'),
  (N'cash_vouchers', N'phieuThuChi'),
  (N'categories', N'danhMuc'),
  (N'dining_tables', N'banAn'),
  (N'expenses', N'chiPhi'),
  (N'ingredients', N'nguyenLieu'),
  (N'invoice_adjustments', N'dieuChinhHoaDon'),
  (N'invoices', N'hoaDon'),
  (N'order_feed', N'tinHieuDonHang'),
  (N'order_item_toppings', N'toppingDaChon'),
  (N'order_items', N'chiTietDonHang'),
  (N'order_recipe_snapshots', N'dinhLuongDonHang'),
  (N'orders', N'donHang'),
  (N'payments', N'thanhToan'),
  (N'payos_checkouts', N'phienThanhToanPayOS'),
  (N'product_toppings', N'toppingDoUong'),
  (N'product_variants', N'kichCoDoUong'),
  (N'products', N'doUong'),
  (N'profiles', N'hoSoNhanVien'),
  (N'purchase_items', N'chiTietPhieuNhap'),
  (N'purchase_receipts', N'phieuNhapHang'),
  (N'recipe_customizations', N'tuyChinhCongThuc'),
  (N'recipe_items', N'chiTietCongThuc'),
  (N'recipes', N'congThuc'),
  (N'reservations', N'giuNguyenLieu'),
  (N'staff_credentials', N'thongTinDangNhap'),
  (N'staff_sessions', N'phienNhanVien'),
  (N'stock_movements', N'bienDongKho'),
  (N'suppliers', N'nhaCungCap'),
  (N'table_sessions', N'phienBan'),
  (N'topping_recipe_items', N'dinhLuongTopping'),
  (N'toppings', N'topping');

DECLARE @columns table (oldName sysname PRIMARY KEY, newName sysname NOT NULL);
INSERT @columns VALUES
  (N'action', N'hanhDong'),
  (N'active', N'hoatDong'),
  (N'actor_id', N'idNguoiThucHien'),
  (N'address', N'diaChi'),
  (N'adjustment_id', N'idDieuChinh'),
  (N'amount', N'soTien'),
  (N'avg_cost', N'giaVonBinhQuan'),
  (N'available', N'conBan'),
  (N'base_price', N'giaGoc'),
  (N'base_price_snapshot', N'giaGocDaChot'),
  (N'cash_requested_at', N'thoiDiemYeuCauTienMat'),
  (N'category', N'nhom'),
  (N'category_id', N'idDanhMuc'),
  (N'choice', N'luaChon'),
  (N'closed_at', N'thoiDiemDong'),
  (N'code', N'ma'),
  (N'completed_at', N'thoiDiemHoanThanh'),
  (N'confirmed_at', N'thoiDiemXacNhan'),
  (N'created_at', N'thoiDiemTao'),
  (N'description', N'moTa'),
  (N'direction', N'chieuThuChi'),
  (N'draft_revision', N'phienBanNhap'),
  (N'email', N'thuDienTu'),
  (N'entity', N'doiTuong'),
  (N'entity_id', N'idDoiTuong'),
  (N'event_key', N'khoaSuKien'),
  (N'expense_id', N'idChiPhi'),
  (N'expires_at', N'thoiDiemHetHan'),
  (N'full_name', N'hoTen'),
  (N'ice', N'mucDa'),
  (N'id', N'dinhDanh'),
  (N'idempotency_key', N'khoaChongTrung'),
  (N'image_url', N'duongDanAnh'),
  (N'ingredient_id', N'idNguyenLieu'),
  (N'ingredient_name_snapshot', N'tenNguyenLieuDaChot'),
  (N'invoice_id', N'idHoaDon'),
  (N'issued_at', N'thoiDiemLap'),
  (N'kind', N'loai'),
  (N'line_total', N'thanhTien'),
  (N'link_id', N'idLienKet'),
  (N'metadata', N'duLieuBoSung'),
  (N'method', N'phuongThuc'),
  (N'name', N'ten'),
  (N'name_snapshot', N'tenDaChot'),
  (N'note', N'ghiChu'),
  (N'on_hand', N'tonThucTe'),
  (N'operation', N'nghiepVu'),
  (N'order_code', N'maDonHang'),
  (N'order_id', N'idDonHang'),
  (N'order_item_id', N'idChiTietDonHang'),
  (N'original_payment_id', N'idThanhToanGoc'),
  (N'paid_payment_id', N'idThanhToanDaGhi'),
  (N'password_hash', N'bamMatKhau'),
  (N'payment_id', N'idThanhToan'),
  (N'phone', N'soDienThoai'),
  (N'posted_at', N'thoiDiemGhiSo'),
  (N'posted_by', N'idNguoiGhiSo'),
  (N'price', N'gia'),
  (N'price_delta', N'giaThem'),
  (N'price_snapshot', N'giaDaChot'),
  (N'product_id', N'idDoUong'),
  (N'qty', N'soLuong'),
  (N'qty_signed', N'soLuongBienDong'),
  (N'quantity', N'dinhLuong'),
  (N'reason', N'lyDo'),
  (N'receipt_id', N'idPhieuNhap'),
  (N'recipe_id', N'idCongThuc'),
  (N'recipe_version', N'phienBanCongThuc'),
  (N'recognized_at', N'thoiDiemGhiNhan'),
  (N'reference', N'maThamChieu'),
  (N'reorder_level', N'nguongDatThem'),
  (N'request_hash', N'bamYeuCau'),
  (N'reservation_expires_at', N'thoiDiemHetGiuHang'),
  (N'reserved', N'soLuongDangGiu'),
  (N'review_required', N'canDoiSoat'),
  (N'revision', N'lanCapNhat'),
  (N'role', N'vaiTro'),
  (N'salt', N'chuoiSalt'),
  (N'session_id', N'idPhienBan'),
  (N'simulated', N'moPhong'),
  (N'size_delta_snapshot', N'giaThemKichCoDaChot'),
  (N'source', N'nguon'),
  (N'staff_id', N'idNhanVien'),
  (N'status', N'trangThai'),
  (N'subtotal', N'tamTinh'),
  (N'sugar', N'mucDuong'),
  (N'supplier_id', N'idNhaCungCap'),
  (N'supplier_name_snapshot', N'tenNhaCungCapDaChot'),
  (N'table_code_snapshot', N'maBanDaChot'),
  (N'table_id', N'idBan'),
  (N'token_hash', N'bamToken'),
  (N'topping_id', N'idTopping'),
  (N'total', N'tongTien'),
  (N'type', N'loaiBienDong'),
  (N'unit', N'donVi'),
  (N'unit_cost', N'donGiaVon'),
  (N'unit_cost_snapshot', N'donGiaVonDaChot'),
  (N'unit_price', N'donGiaBan'),
  (N'updated_at', N'thoiDiemCapNhat'),
  (N'value', N'giaTri'),
  (N'variant_id', N'idKichCo'),
  (N'variant_snapshot', N'kichCoDaChot'),
  (N'version', N'soPhienBan');

BEGIN TRY
    BEGIN TRANSACTION;

    DECLARE @lock int;
    EXEC @lock = sys.sp_getapplock @Resource=N'BienCaPhe:LocalizeSchema', @LockMode=N'Exclusive',
        @LockOwner=N'Transaction', @LockTimeout=10000;
    IF @lock < 0 THROW 50001, 'Could not lock schema migration.', 1;

    IF NOT EXISTS (
        SELECT 1 FROM @tables
        WHERE OBJECT_ID(N'dbo.'+QUOTENAME(newName), N'U') IS NULL
           OR OBJECT_ID(N'dbo.'+QUOTENAME(oldName), N'V') IS NULL
    )
    BEGIN
        COMMIT;
        RETURN;
    END;

    IF EXISTS (
        SELECT 1 FROM @tables
        WHERE OBJECT_ID(N'dbo.'+QUOTENAME(oldName),N'U') IS NULL
           OR OBJECT_ID(N'dbo.'+QUOTENAME(newName)) IS NOT NULL
    )
        THROW 50002, 'The database must have the complete original schema, including payOS.', 1;

    IF EXISTS (
        SELECT 1 FROM @tables t
        JOIN sys.columns c ON c.object_id=OBJECT_ID(N'dbo.'+QUOTENAME(t.oldName),N'U')
        LEFT JOIN @columns m ON m.oldName=c.name
        WHERE m.oldName IS NULL
    )
        THROW 50003, 'Unexpected column in the source schema.', 1;

    IF EXISTS (
        SELECT 1 FROM @tables t JOIN sys.check_constraints c
        ON c.parent_object_id=OBJECT_ID(N'dbo.'+QUOTENAME(t.oldName),N'U')
        WHERE c.is_disabled=1 OR c.is_not_trusted=1 OR c.is_not_for_replication=1
    )
        THROW 50004, 'Unexpected state for a check constraint.', 1;

    -- Record the compatibility projections before the physical columns are renamed.
    DECLARE @views table (oldTable sysname PRIMARY KEY, statement nvarchar(max) NOT NULL);
    INSERT @views
    SELECT t.oldName,N'CREATE VIEW dbo.'+QUOTENAME(t.oldName)+N' AS SELECT '+
        STRING_AGG(CONVERT(nvarchar(max),QUOTENAME(m.newName)+N' AS '+QUOTENAME(c.name)),N', ')
            WITHIN GROUP (ORDER BY c.column_id)
        +N' FROM dbo.'+QUOTENAME(t.newName)+N';'
    FROM @tables t
    JOIN sys.columns c ON c.object_id=OBJECT_ID(N'dbo.'+QUOTENAME(t.oldName),N'U')
    JOIN @columns m ON m.oldName=c.name
    GROUP BY t.oldName,t.newName;

    -- SQL Server blocks column renames when a CHECK or computed expression depends on it.
    DECLARE @expressions table (
        kind varchar(8) NOT NULL, oldTable sysname NOT NULL, newTable sysname NOT NULL,
        oldName sysname NOT NULL, newName sysname NOT NULL, expression nvarchar(max) NOT NULL,
        persisted bit NOT NULL
    );
    INSERT @expressions
    SELECT 'check',t.oldName,t.newName,c.name,c.name,c.definition,0
    FROM @tables t JOIN sys.check_constraints c
        ON c.parent_object_id=OBJECT_ID(N'dbo.'+QUOTENAME(t.oldName),N'U')
    UNION ALL
    SELECT 'computed',t.oldName,t.newName,c.name,m.newName,c.definition,c.is_persisted
    FROM @tables t JOIN sys.computed_columns c
        ON c.object_id=OBJECT_ID(N'dbo.'+QUOTENAME(t.oldName),N'U')
    JOIN @columns m ON m.oldName=c.name;

    DECLARE @command nvarchar(max), @oldField sysname, @newField sysname;
    DECLARE fieldMap CURSOR LOCAL FAST_FORWARD FOR SELECT oldName,newName FROM @columns;
    OPEN fieldMap;
    FETCH NEXT FROM fieldMap INTO @oldField,@newField;
    WHILE @@FETCH_STATUS=0
    BEGIN
        UPDATE @expressions SET expression=REPLACE(expression,QUOTENAME(@oldField),QUOTENAME(@newField));
        FETCH NEXT FROM fieldMap INTO @oldField,@newField;
    END;
    CLOSE fieldMap;
    DEALLOCATE fieldMap;

    DECLARE dropExpression CURSOR LOCAL FAST_FORWARD FOR
        SELECT N'ALTER TABLE dbo.'+QUOTENAME(oldTable)+N' DROP '+
            CASE kind WHEN 'check' THEN N'CONSTRAINT ' ELSE N'COLUMN ' END+QUOTENAME(oldName)
        FROM @expressions ORDER BY kind,oldTable,oldName;
    OPEN dropExpression;
    FETCH NEXT FROM dropExpression INTO @command;
    WHILE @@FETCH_STATUS=0
    BEGIN
        EXEC sys.sp_executesql @command;
        FETCH NEXT FROM dropExpression INTO @command;
    END;
    CLOSE dropExpression;
    DEALLOCATE dropExpression;

    -- Filtered indexes are bound to the source column names.
    DROP INDEX [cash_vouchers_payment_id_key] ON dbo.[cash_vouchers];
    DROP INDEX [one_open_session_per_table] ON dbo.[table_sessions];
    DROP INDEX [active_recipe] ON dbo.[recipes];
    DROP INDEX [orders_qr_key] ON dbo.[orders];
    DROP INDEX [orders_pos_key] ON dbo.[orders];
    DROP INDEX [once_order_accounting_kind] ON dbo.[accounting_events];
    DROP INDEX [once_adjustment_accounting] ON dbo.[accounting_events];
    DROP INDEX [once_expense_accounting] ON dbo.[accounting_events];
    DROP INDEX [payment_operation_key] ON dbo.[payments];
    DROP INDEX [payos_checkouts_link_id] ON dbo.[payos_checkouts];

    DECLARE @oldTable sysname, @newTable sysname, @scope nvarchar(517),
        @fieldScope nvarchar(776);

    DECLARE tableCursor CURSOR LOCAL FAST_FORWARD FOR SELECT oldName,newName FROM @tables ORDER BY oldName;
    OPEN tableCursor;
    FETCH NEXT FROM tableCursor INTO @oldTable,@newTable;

    WHILE @@FETCH_STATUS=0
    BEGIN
        SET @scope=N'dbo.'+QUOTENAME(@oldTable);

        DECLARE columnCursor CURSOR LOCAL STATIC READ_ONLY FOR
            SELECT m.oldName,m.newName FROM sys.columns c
            JOIN @columns m ON m.oldName=c.name
            WHERE c.object_id=OBJECT_ID(@scope,N'U')
            ORDER BY c.column_id;
        OPEN columnCursor;

        FETCH NEXT FROM columnCursor INTO @oldField,@newField;
        WHILE @@FETCH_STATUS=0
        BEGIN
            SET @fieldScope=@scope+N'.'+QUOTENAME(@oldField);
            EXEC sys.sp_rename @objname=@fieldScope, @newname=@newField, @objtype=N'COLUMN';
            FETCH NEXT FROM columnCursor INTO @oldField,@newField;
        END;
        CLOSE columnCursor;
        DEALLOCATE columnCursor;

        EXEC sys.sp_rename @objname=@scope, @newname=@newTable, @objtype=N'OBJECT';
        FETCH NEXT FROM tableCursor INTO @oldTable,@newTable;
    END;
    CLOSE tableCursor;
    DEALLOCATE tableCursor;

    DECLARE addExpression CURSOR LOCAL FAST_FORWARD FOR
        SELECT N'ALTER TABLE dbo.'+QUOTENAME(newTable)+
            CASE kind WHEN 'computed' THEN N' ADD '+QUOTENAME(newName)+N' AS '+expression+
                CASE persisted WHEN 1 THEN N' PERSISTED' ELSE N'' END
            ELSE N' WITH CHECK ADD CONSTRAINT '+QUOTENAME(newName)+N' CHECK '+expression END
        FROM @expressions ORDER BY CASE kind WHEN 'computed' THEN 0 ELSE 1 END,newTable,newName;
    OPEN addExpression;
    FETCH NEXT FROM addExpression INTO @command;
    WHILE @@FETCH_STATUS=0
    BEGIN
        EXEC sys.sp_executesql @command;
        FETCH NEXT FROM addExpression INTO @command;
    END;
    CLOSE addExpression;
    DEALLOCATE addExpression;

    EXEC(N'CREATE UNIQUE INDEX [cash_vouchers_payment_id_key] ON dbo.[phieuThuChi] ([idThanhToan]) WHERE [idThanhToan] IS NOT NULL;');
    EXEC(N'CREATE UNIQUE INDEX [one_open_session_per_table] ON dbo.[phienBan] ([idBan]) WHERE [thoiDiemDong] IS NULL;');
    EXEC(N'CREATE UNIQUE INDEX [active_recipe] ON dbo.[congThuc] ([idDoUong], [idKichCo]) WHERE [hoatDong]=1;');
    EXEC(N'CREATE UNIQUE INDEX [orders_qr_key] ON dbo.[donHang] ([idPhienBan], [khoaChongTrung]) WHERE [nguon]=N''QR'';');
    EXEC(N'CREATE UNIQUE INDEX [orders_pos_key] ON dbo.[donHang] ([idNguoiThucHien], [khoaChongTrung]) WHERE [nguon]=N''POS'';');
    EXEC(N'CREATE UNIQUE INDEX [once_order_accounting_kind] ON dbo.[butToanKeToan] ([idDonHang], [loai]) WHERE [idDonHang] IS NOT NULL;');
    EXEC(N'CREATE UNIQUE INDEX [once_adjustment_accounting] ON dbo.[butToanKeToan] ([idDieuChinh]) WHERE [idDieuChinh] IS NOT NULL;');
    EXEC(N'CREATE UNIQUE INDEX [once_expense_accounting] ON dbo.[butToanKeToan] ([idChiPhi]) WHERE [idChiPhi] IS NOT NULL;');
    EXEC(N'CREATE UNIQUE INDEX [payment_operation_key] ON dbo.[thanhToan] ([idDonHang], [khoaChongTrung]) WHERE [khoaChongTrung] IS NOT NULL;');
    EXEC(N'CREATE UNIQUE INDEX [payos_checkouts_link_id] ON dbo.[phienThanhToanPayOS] ([idLienKet]) WHERE [idLienKet] IS NOT NULL;');

    DECLARE createView CURSOR LOCAL FAST_FORWARD FOR SELECT statement FROM @views ORDER BY oldTable;
    OPEN createView;
    FETCH NEXT FROM createView INTO @command;
    WHILE @@FETCH_STATUS=0
    BEGIN
        EXEC sys.sp_executesql @command;
        FETCH NEXT FROM createView INTO @command;
    END;
    CLOSE createView;
    DEALLOCATE createView;

    COMMIT;
END TRY
BEGIN CATCH
    IF XACT_STATE()<>0 ROLLBACK;
    THROW;
END CATCH;
