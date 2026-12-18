import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import { createPublicGateway, validatePublicOrigin } from "./public-gateway.mjs";

async function start(server, t) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => {
    server.close(resolve);
    server.closeAllConnections();
  }));
  return server.address().port;
}

const origin = validatePublicOrigin("https://qr.hiencoffee.example");
const order = "8da85855-4016-4aeb-83d3-db39011970e2";

test("only customer routes reach Next.js and trusted headers replace public headers", async (t) => {
  const requests = [];
  const web = createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    requests.push({ path: request.url, headers: request.headers, body: Buffer.concat(chunks).toString() });
    response.setHeader("Set-Cookie", ["__Host-hien-table=example; Secure; HttpOnly; Path=/"]);
    response.end("customer");
  });
  const port = await start(web, t);
  const gateway = await start(createPublicGateway(origin, port), t);
  const local = `http://127.0.0.1:${gateway}`;

  for (const path of ["/", "/menu", "/cart", "/payment?id=" + order, "/order?id=" + order,
    "/api/menu/session?table=test", "/api/cart/session", "/api/orders/" + order,
    "/_next/static/example.js", "/images/example.webp", "/media/example.mp4",
    "/_next/image?url=%2Fimages%2Fexample.webp&w=640&q=75"]) {
    assert.equal((await fetch(local + path)).status, 200, path);
  }
  const qr = await fetch(local + "/menu?table=example");
  assert.equal(qr.status, 200);
  assert.equal(requests.at(-1).path, "/api/menu/session?table=example");

  const blocked = ["/admin", "/login", "/api/staff-sql/orders", "/api/admin/orders",
    "/api/auth/session", "/foo", "/_next/image?url=%2Fapi%2Fstaff-sql%2Forders&w=640&q=75"];
  for (const path of blocked) assert.equal((await fetch(local + path)).status, 404, path);
  assert.equal((await fetch(local + "/api/menu", { method: "POST" })).status, 404);
  const malformedImage = new URL("/_next/image", local);
  malformedImage.searchParams.set("url", "/" + String.fromCharCode(92) + "[");
  assert.equal((await fetch(malformedImage)).status, 400);
  assert.equal((await fetch(local + "/menu")).status, 200);

  const body = JSON.stringify({ method: "DEMO_QR", outcome: "success" });
  const response = await fetch(local + "/api/orders/" + order + "/payment", {
    method: "POST", body,
    headers: { Origin: origin.origin, "Content-Type": "application/json", Cookie: "__Host-hien-table=example",
      "X-Forwarded-Host": "localhost", "X-Forwarded-Proto": "http",
      Authorization: "Bearer ignored", "X-Middleware-Subrequest": "ignored" },
  });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("set-cookie"), /Secure; HttpOnly/);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  const sent = requests.at(-1);
  assert.equal(sent.body, body);
  assert.equal(sent.headers.host, origin.host);
  assert.equal(sent.headers.origin, origin.origin);
  assert.equal(sent.headers["x-forwarded-host"], origin.host);
  assert.equal(sent.headers["x-forwarded-proto"], "https");
  assert.equal(sent.headers.authorization, undefined);
  assert.equal(sent.headers["x-middleware-subrequest"], undefined);
  assert.equal(requests.some(({ path }) => blocked.includes(path)), false);
  for (const path of ["/api/orders/" + order + "/payos", "/api/payments/payos/webhook"]) {
    assert.equal((await fetch(local + path, { method: "POST", body: "{}" })).status, 200, path);
    assert.equal((await fetch(local + path)).status, 404, path);
  }
  const assistantPath = "/api/customer-assistant";
  assert.equal((await fetch(local + assistantPath)).status, 404);
  const answer = await fetch(local + assistantPath, {
    method: "POST", body: JSON.stringify({ messages: ["Mấy giờ quán mở cửa?"] }),
    headers: { Origin: origin.origin, "Content-Type": "application/json", Cookie: "__Host-hien-table=example" },
  });
  assert.equal(answer.status, 200);
  assert.equal(answer.headers.get("cache-control"), "private, no-store");
  assert.equal(requests.at(-1).headers.cookie, undefined);
  assert.equal(requests.at(-1).headers.origin, origin.origin);
  assert.equal((await fetch(local + "/api/payments/payos", { method: "POST" })).status, 404);
});

test("only immutable Next assets and public menu images use the edge cache, never sessions or failures", async (t) => {
  const web = createServer((request, response) => {
    response.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    if (request.url.startsWith("/_next/image?")) response.setHeader("Content-Type", "image/webp");
    if (request.url.endsWith("missing.js")) response.statusCode = 404;
    if (request.url.endsWith("cookie.js")) response.setHeader("Set-Cookie", "test=1");
    response.end(JSON.stringify({ cookie: request.headers.cookie, encoding: request.headers["accept-encoding"] }));
  });
  const port = await start(web, t);
  const gateway = await start(createPublicGateway(origin, port), t);
  const get = (path) => fetch("http://127.0.0.1:" + gateway + path,
    { headers: { Cookie: "table=private", "Accept-Encoding": "gzip" } });
  const asset = await get("/_next/static/chunks/main-abcdef123.js");
  assert.deepEqual(await asset.json(), { encoding: "gzip" });
  assert.match(asset.headers.get("vercel-cdn-cache-control"), /immutable/);
  const image = await get("/_next/image?url=%2Fimages%2Fhien%2Fbac-xiu.webp&w=640&q=75");
  assert.equal(image.headers.get("vercel-cdn-cache-control"), "public, max-age=300");
  assert.deepEqual(await image.json(), {});
  for (const path of ["/menu", "/api/menu", "/api/cart/session", "/_next/static/missing.js", "/_next/static/cookie.js",
    "/_next/image?url=%2Fapi%2Fmenu%2Fproduct-image%2F" + order + "&w=640&q=75"]) {
    const result = await get(path);
    assert.equal(result.headers.get("vercel-cdn-cache-control"), null);
    assert.equal(result.headers.get("cache-control"), "private, no-store");
    if (path === "/menu") assert.deepEqual(await result.json(), { cookie: "table=private", encoding: "gzip" });
  }
  assert.equal((await get("/api/staff-sql/session")).status, 404);
});

test("QR redirects finish at headers and preserve the private table cookie", async (t) => {
  const port = await start(createServer((request, response) => {
    response.writeHead(303, { Location: "/menu", "Set-Cookie": "table=example; Secure; HttpOnly" });
    response.flushHeaders(); // Simulate a delayed end of the upstream stream.
  }), t);
  const gateway = await start(createPublicGateway(origin, port), t);
  const result = await fetch("http://127.0.0.1:" + gateway + "/menu?table=example", {
    redirect: "manual", signal: AbortSignal.timeout(3000),
  });
  assert.equal(result.status, 303);
  assert.equal(result.headers.get("location"), "/menu");
  assert.match(result.headers.get("set-cookie"), /Secure; HttpOnly/);
  assert.equal(result.headers.get("cache-control"), "private, no-store");
  assert.equal(result.headers.get("content-length"), "0");
  assert.equal(await result.text(), "");
});
