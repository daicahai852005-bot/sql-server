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
