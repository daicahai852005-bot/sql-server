import { connection, NextResponse } from "next/server";
import { readPublicMenu } from "@/lib/catalog/public";
import { accessError } from "@/lib/auth/api-response";

export async function GET() {
  await connection();
  const menu = await readPublicMenu();
  if (!menu) return accessError("unavailable");
  return NextResponse.json({ data: menu }, { headers: { "Cache-Control": "no-store" } });
}
