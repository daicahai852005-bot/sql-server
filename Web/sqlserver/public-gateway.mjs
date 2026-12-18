import { createServer, request as forward } from "node:http";

const customerPages = new Set(["/", "/menu", "/cart", "/checkout", "/payment", "/order", "/favicon.ico"]);
const assistantPath = "/api/customer-assistant";
const readOnlyApi = new Set(["/api/menu", "/api/menu/session", "/api/cart/session"]);
const uuid = "[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}";
const orderRoute = new RegExp(`^/api/orders/${uuid}$`, "i");
const payOsRoute = new RegExp("^/api/orders/" + uuid + "/payos$", "i");
const paymentRoute = new RegExp(`^/api/orders/${uuid}/payment$`, "i");
const productImageRoute = new RegExp(`^/api/menu/product-image/${uuid}$`, "i");
const staticPrefixes = ["/_next/static/", "/images/", "/media/"];
const forwardedHeaders = [
  "accept", "accept-language", "cache-control", "content-length", "content-type", "cookie", "if-modified-since",
  "if-none-match", "origin", "range", "referer", "rsc", "next-router-prefetch", "next-router-segment-prefetch",
  "next-router-state-tree", "next-url", "user-agent",
];
const connectionHeaders = new Set(["connection", "keep-alive", "proxy-authenticate", "proxy-authorization",
  "te", "trailer", "transfer-encoding", "upgrade"]);

function permits(target, method) {
  const { pathname } = target;
  if (method === "POST") return pathname === assistantPath || pathname === "/api/orders" || pathname === "/api/payments/payos/webhook"
    || paymentRoute.test(pathname) || payOsRoute.test(pathname);
  if (method !== "GET" && method !== "HEAD") return false;
  if (pathname === "/_next/image") {
    const source = target.searchParams.get("url");
    if (!source?.startsWith("/") || source.startsWith("//")) return false;
    const image = new URL(source, target);
    return image.origin === target.origin && (productImageRoute.test(image.pathname)
      || staticPrefixes.some((prefix) => image.pathname.startsWith(prefix)));
  }
  return customerPages.has(pathname) || readOnlyApi.has(pathname) || orderRoute.test(pathname)
    || productImageRoute.test(pathname) || staticPrefixes.some((prefix) => pathname.startsWith(prefix));
}

export function validatePublicOrigin(value) {
  const origin = new URL(value);
  if (origin.protocol !== "https:" || origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash ||
      !origin.hostname.includes(".") || origin.hostname === "localhost" || origin.hostname.endsWith(".localhost") ||
      /^\d+\.\d+\.\d+\.\d+$/.test(origin.hostname)) {
    throw new Error("Địa chỉ khách phải là tên miền HTTPS, không kèm đường dẫn.");
  }
  return origin;
}

export function createPublicGateway(origin, upstreamPort) {
  return createServer((incoming, outgoing) => {
    const raw = incoming.url ?? "";
    if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) {
      outgoing.writeHead(400).end();
      return;
    }
    let target;
    let allowed;
    try {
      target = new URL(raw, origin);
      allowed = target.origin === origin.origin && permits(target, incoming.method);
    } catch {
      outgoing.writeHead(400, { "Cache-Control": "no-store" }).end();
      return;
    }
    if (!allowed) {
      outgoing.writeHead(404, { "Cache-Control": "no-store" }).end();
      return;
    }

    const headers = Object.fromEntries(forwardedHeaders
      .filter((name) => incoming.headers[name] !== undefined)
      .map((name) => [name, incoming.headers[name]]));
    const asset = target.pathname.startsWith("/_next/static/");
    const publicImage = target.pathname === "/_next/image" && target.searchParams.getAll("url").length === 1
      && /^\/images\/hien\/[\w.-]+\.(webp|png|jpe?g)$/i.test(target.searchParams.get("url"));
    if (target.pathname === assistantPath || asset || publicImage) delete headers.cookie;
    // Compress public files before crossing the tunnel, not just on the last hop to the phone.
    const menuPage = target.pathname === "/menu" && !target.searchParams.has("table");
    if ((asset || menuPage || target.pathname === "/api/menu") && incoming.headers["accept-encoding"])
      headers["accept-encoding"] = incoming.headers["accept-encoding"];
    headers.host = origin.host;
    headers["x-forwarded-host"] = origin.host;
    headers["x-forwarded-proto"] = "https";
    headers["x-forwarded-port"] = origin.port || "443";

    // Resolve QR links directly so Next.js does not rewrite HTTPS back to its HTTP listener.
    const pathname = incoming.method === "GET" && target.pathname === "/menu" && target.searchParams.has("table")
      ? "/api/menu/session" : target.pathname;
    const upstream = forward({
      hostname: "127.0.0.1", port: upstreamPort,
      path: pathname + target.search, method: incoming.method, headers,
    }, (response) => {
      const responseHeaders = Object.fromEntries(Object.entries(response.headers)
        .filter(([name]) => !connectionHeaders.has(name)));
      const immutable = asset && response.statusCode === 200 && !responseHeaders["set-cookie"]
        && /\bpublic\b/i.test(responseHeaders["cache-control"] ?? "")
        && /\bimmutable\b/i.test(responseHeaders["cache-control"] ?? "");
      if (immutable) {
        responseHeaders["vercel-cdn-cache-control"] = "public, max-age=31536000, immutable";
      } else if (publicImage && response.statusCode === 200 && !responseHeaders["set-cookie"]
        && /^image\/(webp|avif|png|jpeg)\b/i.test(responseHeaders["content-type"] ?? "")
        && /\bpublic\b/i.test(responseHeaders["cache-control"] ?? "")) {
        responseHeaders["cache-control"] = "public, max-age=300, must-revalidate";
        responseHeaders["vercel-cdn-cache-control"] = "public, max-age=300";
      } else if (asset || !staticPrefixes.some((prefix) => target.pathname.startsWith(prefix))) {
        delete responseHeaders["vercel-cdn-cache-control"];
        delete responseHeaders["cdn-cache-control"];
        responseHeaders["cache-control"] = "private, no-store";
      }
      // This endpoint only sets the table cookie and redirects. An explicit empty
      // response lets proxies finish it without waiting for the final stream chunk.
      if (pathname === "/api/menu/session" && response.statusCode === 303 && responseHeaders.location) {
        responseHeaders["content-length"] = "0";
        response.on("error", () => upstream.destroy());
        response.resume();
        outgoing.writeHead(303, responseHeaders).end();
        return;
      }
      outgoing.writeHead(response.statusCode ?? 502, responseHeaders);
      response.on("error", () => outgoing.destroy());
      response.pipe(outgoing);
    });
    upstream.setTimeout(25_000, () => upstream.destroy());
    upstream.on("error", () => {
      if (outgoing.headersSent) outgoing.destroy();
      else outgoing.writeHead(502, { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" }).end("Web Biển Cà Phê tạm thời gián đoạn.");
    });
    outgoing.on("close", () => upstream.destroy());
    incoming.on("aborted", () => upstream.destroy());
    incoming.pipe(upstream);
  });
}
