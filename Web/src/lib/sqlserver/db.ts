
import "server-only";
import { ConnectionPool, ISOLATION_LEVEL, type Request, type Transaction } from "mssql/msnodesqlv8";

export const sqlServerMode = process.env.HIEN_SQLSERVER === "1";
let connecting: Promise<ConnectionPool> | undefined;

export async function pool() {
  if (!sqlServerMode) throw new Error("SQL Server mode disabled");
  if (!connecting) {
    const connectionString = process.env.HIEN_SQL_CONNECTION ??
      "Driver={ODBC Driver 17 for SQL Server};Server=lpc:localhost;Database=HienCoffeeSqlServer;Trusted_Connection=yes;TrustServerCertificate=yes";
    const configuration = { server: "localhost", database: "HienCoffeeSqlServer", connectionString,
      options: { useUTC: true } };
    const connection = new ConnectionPool(configuration);
    connection.on("error", () => {
      if (connection.connected) return;
      connecting = undefined;
      void connection.close();
    });
    connecting = connection.connect().catch((error: unknown) => {
      connecting = undefined;
      throw error;
    });
  }
  return connecting;
}

type Parameter = number | boolean | string | Date | null;
type Connection = ConnectionPool | Transaction;

export async function rows<T>(connection: Connection, statement: string, values: Record<string, Parameter> = {}) {
  const command: Request = connection.request();
  for (const [key, value] of Object.entries(values)) command.input(key, value);
  return (await command.query<T>(statement)).recordset;
}

export async function transaction<T>(action: (tx: Transaction) => Promise<T>) {
  const tx = (await pool()).transaction();
  await tx.begin(ISOLATION_LEVEL.SERIALIZABLE);
  try {
    const result = await action(tx);
    await tx.commit();
    return result;
  } catch (error) {
    try { await tx.rollback(); } catch { /* SQL Server may already have rolled back. */ }
    throw error;
  }
}

export class SqlRule extends Error {
  constructor(readonly code: string) { super(code); }
}
