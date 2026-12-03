import "server-only";
import { createServerClient, type CookieMethodsServer } from "@supabase/ssr";
import type { Database } from "@/types/database";

const production = process.env.NODE_ENV === "production";

export const employeeCookie = {
  name: production ? "__Host-coffee-employee" : "coffee-employee",
  path: "/",
  httpOnly: true,
  sameSite: "lax",
  secure: production,
} as const;

export function createEmployeeClient(cookies: CookieMethodsServer) {
  const {
    NEXT_PUBLIC_SUPABASE_URL: url,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publishableKey,
  } = process.env;

  if (!url || !publishableKey) return null;

  return createServerClient<Database>(url, publishableKey, {
    cookies: { ...cookies, encode: "tokens-only" },
    cookieOptions: employeeCookie,
    global: {
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
    },
  });
}
