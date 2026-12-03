import { type NextRequest, NextResponse } from "next/server";
import { createEmployeeClient } from "@/lib/supabase/auth-client";

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === "/menu") {
    const tokens = request.nextUrl.searchParams.getAll("table");
    if (request.method === "GET" && tokens.length > 0) {
      const destination = request.nextUrl.clone();
      destination.pathname = "/api/menu/session";
      destination.search = "";
      if (tokens.length === 1 && /^[A-Za-z0-9_-]{43}$/.test(tokens[0])) {
        destination.searchParams.set("table", tokens[0]);
      }
      return NextResponse.rewrite(destination);
    }
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });

  // POST actions and handlers validate their own requests and own any cookie writes.
  if (request.method === "GET" || request.method === "HEAD") {
    const supabase = createEmployeeClient({
      getAll: () => request.cookies.getAll(),
      setAll(updates, headers) {
        for (const { name, value } of updates) request.cookies.set(name, value);
        const refreshed = NextResponse.next({ request });

        for (const cookie of response.cookies.getAll()) refreshed.cookies.set(cookie);
        for (const { name, value, options } of updates) {
          refreshed.cookies.set(name, value, options);
        }
        for (const [name, value] of Object.entries(headers)) {
          refreshed.headers.set(name, value);
        }
        response = refreshed;
      },
    });

    // This only refreshes cookies. Each protected entry point verifies access itself.
    await supabase?.auth.getClaims();
  }

  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*", "/api/auth/:path*", "/login", "/menu"],
};
