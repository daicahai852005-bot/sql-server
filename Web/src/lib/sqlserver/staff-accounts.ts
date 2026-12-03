
import "server-only";
import { randomUUID } from "node:crypto";
import { isEmployeeRole, type EmployeeRole } from "@/lib/auth/employee";
import { isUuid } from "@/lib/ordering/model";
import { pool, rows, SqlRule, transaction } from "./db";
import { staffPasswordDigest, type StaffIdentity } from "./staff-auth";

type Account = {
  id: string; name: string; email: string; role: EmployeeRole; active: boolean;
  createdAt: string; revision: string; source: string | null; creator: string | null;
};

const accountSelect = `
  SELECT LOWER(CONVERT(varchar(36),p.id)) id,p.full_name name,c.email,p.role,p.active,
    CONVERT(varchar(35),p.created_at,127) createdAt,CONVERT(varchar(35),p.updated_at,127) revision,
    event.source,creator.full_name creator
  FROM dbo.profiles p JOIN dbo.staff_credentials c ON c.id=p.id
  OUTER APPLY (
    SELECT TOP(1) a.actor_id,JSON_VALUE(a.metadata,'$.source') source
    FROM dbo.audit_logs a WHERE a.entity=N'staff_accounts' AND a.action=N'STAFF_ACCOUNT_CREATED' AND a.entity_id=p.id
    ORDER BY a.created_at,a.id
  ) event
  LEFT JOIN dbo.profiles creator ON creator.id=event.actor_id`;

function requireAdmin(staff: StaffIdentity) {
  if (staff.role !== "ADMIN") throw new SqlRule("FORBIDDEN");
}

function sourceLabel(source: string | null, creator: string | null, email: string) {
  if (source === "WINFORMS") return creator ? "WinForms · " + creator : "WinForms";
  if (source === "SCRIPT") return "Script tạo tài khoản";
  if (/^(workspace-[a-f0-9]{12}|(?:verify|mobile)-[a-f0-9]{10}|v[a-f0-9]{8})@hiencoffee\.test$/i.test(email))
    return "Kiểm thử theo mẫu email";
  return "Chưa ghi nhận";
}

export async function staffAccounts(staff: StaffIdentity) {
  requireAdmin(staff);
  const accounts = await rows<Account>(await pool(), accountSelect + " ORDER BY p.active DESC,p.created_at DESC,c.email");
  const actorId = staff.id.toLowerCase();
  return accounts.map(({ source, creator, ...account }) =>
    ({ ...account, source: sourceLabel(source, creator, account.email), current: account.id === actorId }));
}

export async function writeStaffAccount(staff: StaffIdentity, id: string | null, operation: string, body: Record<string, unknown>) {
  requireAdmin(staff);
  const { requestKey, revision } = body;
  if (!isUuid(requestKey) || (id !== null && (typeof revision !== "string" || revision.length < 19 || revision.length > 35)))
    throw new SqlRule("INVALID_INPUT");

  const fullName = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const role = body.role;
  const active = body.active;
  const password = body.password;
  const editingDetails = operation === "create" || operation === "update";
  const writingPassword = operation === "create" || operation === "password";
  if (editingDetails && (!fullName || fullName.length > 120 || email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !isEmployeeRole(role))) throw new SqlRule("INVALID_INPUT");
  if (operation === "active" && typeof active !== "boolean") throw new SqlRule("INVALID_INPUT");
  if (writingPassword && (typeof password !== "string" || password.length < 12 || password.length > 128 || !password.trim()))
    throw new SqlRule("ACCOUNT_PASSWORD_LENGTH");
  const digest = writingPassword ? await staffPasswordDigest(password as string) : null;
  const action = operation === "create" ? "STAFF_ACCOUNT_CREATED" : "STAFF_ACCOUNT_" + operation.toUpperCase();
  const actorId = staff.id.toLowerCase();

  return transaction(async (db) => {
    const [lock] = await rows<{ result: number }>(db, `
      DECLARE @result int;
      EXEC @result=sys.sp_getapplock @Resource=N'HIEN_SQL_STAFF_ACCOUNT_WRITE',@LockMode=N'Exclusive',@LockOwner=N'Transaction',@LockTimeout=5000;
      SELECT @result result;`);
    if (!lock || lock.result < 0) throw new SqlRule("ACCOUNT_BUSY");
    const [actor] = await rows<{ allowed: number }>(db, `
      SELECT 1 allowed FROM dbo.profiles WITH (UPDLOCK,HOLDLOCK) WHERE id=@id AND active=1 AND role=N'ADMIN'`, { id: staff.id });
    if (!actor) throw new SqlRule("FORBIDDEN");

    const [prior] = await rows<{ actor: string; action: string; target: string; revoked: string }>(db, `
      SELECT LOWER(CONVERT(varchar(36),actor_id)) actor,action,LOWER(CONVERT(varchar(36),entity_id)) target,
        JSON_VALUE(metadata,'$.revoked') revoked
      FROM dbo.audit_logs WHERE id=@requestKey AND entity=N'staff_accounts'`, { requestKey });
    if (prior) {
      if (prior.actor !== actorId || prior.action !== action || (id !== null && prior.target !== id))
        throw new SqlRule("IDEMPOTENCY_CONFLICT");
      return { id: prior.target, reauthenticate: prior.target === actorId && prior.revoked === "true" };
    }

    const [before] = id === null ? [] : await rows<Account>(db, accountSelect + " WHERE p.id=@id", { id });
    if (id !== null && !before) throw new SqlRule("ACCOUNT_NOT_FOUND");
    if (before?.role === "ADMIN" && (editingDetails || writingPassword)) throw new SqlRule("ACCOUNT_ADMIN_PROTECTED");
    if (before && before.revision !== revision) throw new SqlRule("ACCOUNT_CHANGED");
    const target = before?.id ?? randomUUID();
    const nextRole = editingDetails && isEmployeeRole(role) ? role : before?.role ?? "STAFF";
    const nextActive = operation === "active" && typeof active === "boolean" ? active : before?.active ?? true;
    if (target === actorId && (!nextActive || nextRole !== "ADMIN")) throw new SqlRule("ACCOUNT_SELF_RESTRICTED");
    if (before?.active && before.role === "ADMIN" && (!nextActive || nextRole !== "ADMIN")) {
      const [other] = await rows<{ found: number }>(db, `
        SELECT TOP(1) 1 found FROM dbo.profiles p JOIN dbo.staff_credentials c ON c.id=p.id
        WHERE p.active=1 AND p.role=N'ADMIN' AND p.id<>@id`, { id: target });
      if (!other) throw new SqlRule("ACCOUNT_LAST_ADMIN");
    }
    if (editingDetails) {
      const [duplicate] = await rows<{ found: number }>(db, `
        SELECT 1 found FROM dbo.staff_credentials WHERE email=@email AND id<>@id`, { email, id: target });
      if (duplicate) throw new SqlRule("ACCOUNT_EMAIL_IN_USE");
    }

    const changedEmail = !!before && editingDetails && before.email !== email;
    const revoke = !!before && (writingPassword || changedEmail || before.role !== nextRole || before.active !== nextActive);
    if (digest && !before) {
      await rows(db, `
        INSERT dbo.profiles(id,full_name,role,active) VALUES (@id,@name,@role,1);
        INSERT dbo.staff_credentials(id,email,salt,password_hash) VALUES (@id,@email,@salt,@passwordHash);`,
      { id: target, name: fullName, role: nextRole, email, ...digest });
    } else if (before) {
      await rows(db, `
        UPDATE dbo.profiles SET full_name=@name,role=@role,active=@active,updated_at=SYSDATETIMEOFFSET() WHERE id=@id`,
      { id: target, name: editingDetails ? fullName : before.name, role: nextRole, active: nextActive });
      if (digest) await rows(db, `
        UPDATE dbo.staff_credentials SET salt=@salt,password_hash=@passwordHash WHERE id=@id`, { id: target, ...digest });
      if (changedEmail) await rows(db, "UPDATE dbo.staff_credentials SET email=@email WHERE id=@id", { id: target, email });
      if (revoke) await rows(db, "DELETE dbo.staff_sessions WHERE staff_id=@id", { id: target });
    }

    await rows(db, `
      INSERT dbo.audit_logs(id,actor_id,action,entity,entity_id,metadata)
      VALUES (@requestKey,@actor,@action,N'staff_accounts',@target,@metadata)`, {
      requestKey, actor: staff.id, action, target,
      metadata: JSON.stringify({
        source: "WINFORMS", beforeRole: before?.role ?? null, afterRole: nextRole,
        beforeActive: before?.active ?? null, afterActive: nextActive, changedEmail, revoked: revoke,
      }),
    });
    return { id: target, reauthenticate: target === actorId && revoke };
  });
}
