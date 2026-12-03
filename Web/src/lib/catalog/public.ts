import "server-only";
import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
import type { Database } from "@/types/database";
import { localMenuImages } from "./presentation";
import type { ResolvedSession } from "./types";
import { sqlServerMode } from "@/lib/sqlserver/db";
import { resolveSqlSession, sqlCatalog } from "@/lib/sqlserver/catalog";

function publicClient() {
  const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key } = process.env;
  if (!url || !key) return null;
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
}

export const imageBucket = "menu-images";
export const storedImagePattern = /^menu-images\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\.webp$/;

export function catalogImageUrl(value: string | null) {
  if (!value) return null;
  if (localMenuImages.some(({ image }) => image === value)) return value;
  if (sqlServerMode && /^\/api\/menu\/product-image\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\?v=-?\d+$/i.test(value)) return value;
  if (storedImagePattern.test(value)) {
    const { NEXT_PUBLIC_SUPABASE_URL: url } = process.env;
    return url ? new URL(`/storage/v1/object/public/${value}`, url).href : null;
  }
  return null;
}

export function hashTableToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export const isTableToken = (token: unknown): token is string => typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);

export const customerCookie = process.env.NODE_ENV === "production" ? "__Host-hien-table" : "hien-table";
export const customerCookieOptions = {
  httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/",
} as const;

export async function resolveTableToken(token: string | null): Promise<ResolvedSession> {
  if (!isTableToken(token)) return { status: "invalid" };
  if (sqlServerMode) {
    try { return await resolveSqlSession(hashTableToken(token)); }
    catch { return { status: "unavailable" }; }
  }
  const response = await publicClient()?.rpc("phase5_resolve_session", { p_hash: hashTableToken(token) });
  return response?.data ?? { status: "unavailable" };
}

export async function readPublicMenu() {
  if (sqlServerMode) {
    try {
      const { menu } = await sqlCatalog();
      return { ...menu, products: menu.products.map((product) => ({ ...product, image: catalogImageUrl(product.image) })) };
    } catch { return null; }
  }
  const client = publicClient();
  if (!client) return null;
  const [result, recipes] = await Promise.all([client.rpc("phase5_public_menu"), client.rpc("phase6_menu_choices")]);
  const menu = result?.data;
  return menu ? {
    ...menu,
    products: menu.products.map((product) => ({
      ...product, image: catalogImageUrl(product.image),
      recipes: recipes.data?.filter(({ productId }) => product.id === productId),
    })),
  } : null;
}
