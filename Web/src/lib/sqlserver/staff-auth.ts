
import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { isEmployeeRole, type EmployeeRole } from "@/lib/auth/employee";
import { pool, rows } from "./db";

export type StaffIdentity = { id: string; name: string; role: EmployeeRole };
type Credential = StaffIdentity & { salt: string; passwordHash: string };
const derive = promisify(scrypt);
const fakeSalt = randomBytes(16).toString("hex");
const fakeHash = randomBytes(64);
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

export async function staffPasswordDigest(password: string) {
  const salt = randomBytes(16).toString("hex");
  const digest = await derive(password, salt, 64) as Buffer;
  return { salt, passwordHash: digest.toString("hex") };
}

function bearerHash(request: Request) {
  const value = request.headers.get("Authorization");
  return value && /^Bearer [A-Za-z0-9_-]{43}$/.test(value) ? hash(value.slice(7)) : null;
}

export async function logoutStaff(request: Request) {
  const token = bearerHash(request);
  if (token) await rows(await pool(), "DELETE dbo.staff_sessions WHERE token_hash=@token", { token });
}

export async function loginStaff(email: string, password: string) {
  const connection = await pool();
  const [staff] = await rows<Credential>(connection, [
    "SELECT CONVERT(varchar(36),p.id) id,p.full_name name,p.role,c.salt,c.password_hash passwordHash",
    "FROM dbo.staff_credentials c JOIN dbo.profiles p ON p.id=c.id",
    "WHERE c.email=@email AND p.active=1",
  ].join(" "), { email: email.trim().toLowerCase() });
  const trial = await derive(password, staff?.salt ?? fakeSalt, 64) as Buffer;
  if (!timingSafeEqual(trial, staff ? Buffer.from(staff.passwordHash, "hex") : fakeHash)
    || !staff || !isEmployeeRole(staff.role)) return null;

  const token = randomBytes(32).toString("base64url");
  const [session] = await rows<{ staffId: string }>(connection, `
    INSERT dbo.staff_sessions(token_hash,staff_id,expires_at)
    OUTPUT CONVERT(varchar(36),inserted.staff_id) staffId
    SELECT @token,p.id,DATEADD(hour,8,SYSDATETIMEOFFSET())
    FROM dbo.profiles p WITH (UPDLOCK,HOLDLOCK) JOIN dbo.staff_credentials c ON c.id=p.id
    WHERE p.id=@id AND p.active=1 AND p.role=@role AND c.email=@email AND c.password_hash=@passwordHash`,
  { token: hash(token), id: staff.id, role: staff.role, email: email.trim().toLowerCase(), passwordHash: staff.passwordHash });
  return session ? { token, name: staff.name, role: staff.role } : null;
}

export async function authenticateStaff(request: Request) {
  const token = bearerHash(request);
  if (!token) return null;
  const [staff] = await rows<StaffIdentity>(await pool(), [
    "SELECT CONVERT(varchar(36),p.id) id,p.full_name name,p.role",
    "FROM dbo.staff_sessions s JOIN dbo.profiles p ON p.id=s.staff_id",
    "WHERE s.token_hash=@token AND s.expires_at>SYSDATETIMEOFFSET() AND p.active=1",
  ].join(" "), { token });
  return staff && isEmployeeRole(staff.role) ? staff : null;
}
