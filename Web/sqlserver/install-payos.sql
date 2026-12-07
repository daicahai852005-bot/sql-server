SET NOCOUNT ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
BEGIN TRANSACTION;
IF OBJECT_ID(N'dbo.payos_checkouts',N'U') IS NULL AND OBJECT_ID(N'dbo.phienThanhToanPayOS',N'U') IS NULL
BEGIN
  CREATE TABLE dbo.payos_checkouts (
    order_id uniqueidentifier NOT NULL PRIMARY KEY REFERENCES dbo.orders(id),
    order_code bigint NOT NULL UNIQUE,
    amount bigint NOT NULL CHECK (amount BETWEEN 1 AND 9007199254740991),
    expires_at datetimeoffset(6) NOT NULL,
    link_id varchar(64) NULL,
    paid_payment_id uniqueidentifier NULL REFERENCES dbo.payments(id),
    review_required bit NOT NULL DEFAULT (0)
  );
  CREATE UNIQUE INDEX payos_checkouts_link_id ON dbo.payos_checkouts(link_id) WHERE link_id IS NOT NULL;
END;
COMMIT;
