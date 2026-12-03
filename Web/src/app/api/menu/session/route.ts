import { NextResponse, type NextRequest } from "next/server";
import { customerCookie, customerCookieOptions, resolveTableToken } from "@/lib/catalog/public";

export async function GET(request: NextRequest) {
  const tokens = request.nextUrl.searchParams.getAll("table");
  const token = tokens.length === 1 ? tokens[0] : null;
  const result = await resolveTableToken(token);
  const response = new NextResponse(null, {
    status: 303,
    headers: { Location: result.status === "valid" ? "/menu" : `/menu?session=${result.status}` },
  });
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  if (result.status === "valid" && token) {
    response.cookies.set(customerCookie, token, { ...customerCookieOptions, expires: new Date(result.expiresAt) });
  } else {
    response.cookies.set(customerCookie, "", { ...customerCookieOptions, maxAge: 0 });
  }
  return response;
}
