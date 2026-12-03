import "server-only";

type ArchiveEntity = "orders" | "purchase_receipts" | "expenses" | "dining_tables" | "suppliers" | "ingredients";

// Only use application-owned SQL expressions here, never request input.
export function notArchived(entity: ArchiveEntity, idExpression: string) {
  return `NOT EXISTS (SELECT 1 FROM dbo.audit_logs archived
    WHERE archived.action=N'TEST_RECORD_ARCHIVED' AND archived.entity=N'${entity}' AND archived.entity_id=${idExpression})`;
}

export function operationalRows(entity: ArchiveEntity) {
  return `(SELECT data.* FROM dbo.${entity} data WHERE ${notArchived(entity, "data.id")})`;
}
