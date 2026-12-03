import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { createEmployeeClient, employeeCookie } from "./auth-client";

export async function createRequestClient(writable = false) {
  // Auth checks expiry against the current time and must run on a live request.
  await connection();
  const cookieStore = await cookies();

  return createEmployeeClient({
    getAll: () => cookieStore.getAll(),
    // Proxy persists refreshes before a Server Component reads the session.
    setAll: writable ? (updates) => {
      for (const { name, value, options } of updates) {
        cookieStore.set(name, value, options);
      }
    } : () => {},
  });
}

export async function clearEmployeeCookies() {
  const cookieStore = await cookies();
  const { name: baseName, ...options } = employeeCookie;

  for (const { name } of cookieStore.getAll()) {
    if (name === baseName || name.startsWith(`${baseName}.`)) {
      cookieStore.set(name, "", { ...options, maxAge: 0 });
    }
  }
}
