
import { randomBytes, scryptSync } from "node:crypto";
import sql from "mssql/msnodesqlv8.js";

const email = process.argv[2]?.trim().toLowerCase();
const password = process.env.HIEN_SQL_STAFF_PASSWORD;
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
    !password || password.length < 12 || password.length > 128) {
  console.error("Pass a staff email and set HIEN_SQL_STAFF_PASSWORD to a password of 12–128 characters.");
  process.exitCode = 1;
} else {
  const connectionString = process.env.HIEN_SQL_CONNECTION ??
    "Driver={ODBC Driver 17 for SQL Server};Server=lpc:localhost;Database=HienCoffeeSqlServer;Trusted_Connection=yes;TrustServerCertificate=yes";
  const connection = await new sql.ConnectionPool({ server: "localhost", database: "HienCoffeeSqlServer", connectionString,
    options: { useUTC: true } }).connect();
  try {
    const salt = randomBytes(16).toString("hex");
    await connection.request().input("email", email).input("salt", salt)
      .input("hash", scryptSync(password, salt, 64).toString("hex"))
      .query([
        "SET XACT_ABORT ON; BEGIN TRANSACTION;",
        "IF EXISTS (SELECT 1 FROM dbo.staff_credentials WITH (UPDLOCK,HOLDLOCK) WHERE email=@email)",
        "  THROW 50002, 'Staff account already exists.', 1;",
        "DECLARE @id uniqueidentifier=NEWID();",
        "INSERT dbo.profiles(id,full_name,role,active) VALUES (@id,N'Quản trị viên SQL Server',N'ADMIN',1);",
        "INSERT dbo.staff_credentials(id,email,salt,password_hash) VALUES (@id,@email,@salt,@hash);",
        "INSERT dbo.audit_logs(action,entity,entity_id,metadata) VALUES (N'STAFF_ACCOUNT_CREATED',N'staff_accounts',@id,N'{\"source\":\"SCRIPT\"}');",
        "COMMIT TRANSACTION;",
      ].join("\n"));
    console.log("Local SQL Server staff account provisioned.");
  } finally { await connection.close(); }
}
