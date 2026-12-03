import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { createAuthFixture, fixturePassword } from "./auth-fixture";
import { mockFeed } from "./order-feed-fixture";

const fixture = createAuthFixture({ catalog: true, ordering: true });
test.beforeAll(() => fixture.start());
test.afterAll(() => fixture.stop());

async function login(page: Page, role: string) {
  await page.goto("/login");
  await page.getByLabel("Email công việc").fill(`${role}@example.test`);
  await page.getByLabel("Mật khẩu").fill(fixturePassword);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

async function expireCookie(context: BrowserContext) {
  const cookie = (await context.cookies()).find(({ name }) => name === "__Host-coffee-employee");
  if (!cookie) throw new Error("Missing employee session");
  const current = JSON.parse(Buffer.from(cookie.value.replace(/^base64-/, ""), "base64url").toString("utf8"));
  await context.addCookies([{ ...cookie, value: `base64-${Buffer.from(JSON.stringify({ ...current, expires_at: 1 })).toString("base64url")}` }]);
}

test("persisted QR orders refresh both devices, deduplicate Realtime, and survive reconnect", async ({ page, browser, baseURL }, info) => {
  test.setTimeout(80_000);
  const socket = await mockFeed(page);
  let fetches = 0;
  page.on("request", (request) => { if (new URL(request.url()).pathname === "/api/admin/orders") fetches++; });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await login(page, "admin");
  await page.getByRole("link", { name: "Đơn hàng", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Đơn hàng", exact: true })).toBeVisible();
  await expect(page.getByText("Đã kết nối", { exact: true })).toBeVisible();
  expect(socket.tokens.size).toBeGreaterThan(0);
  const credential = await page.request.get("/api/admin/orders/realtime");
  expect(Object.keys((await credential.json()).data).sort()).toEqual(["employeeId", "role", "token"]);
  expect(credential.headers()["cache-control"]).toContain("no-store");

  const customer = await browser.newPage({ baseURL, viewport: { width: 375, height: 812 } });
  try {
    await customer.goto(await fixture.qrFor("B03"));
    await customer.getByRole("button", { name: "Tùy chỉnh Cà phê sữa" }).click();
    const product = customer.getByRole("dialog", { name: "Cà phê sữa" });
    await product.getByRole("radio", { name: /Lớn/ }).check();
    await product.getByRole("radio", { name: "Ít đá" }).check();
    await product.getByRole("checkbox", { name: /Thạch cà phê/ }).check();
    await product.getByLabel("Ghi chú").fill("Đem ra bàn");
    await product.getByRole("button", { name: /Thêm vào giỏ/ }).click();
    await customer.getByRole("link", { name: "Xem giỏ hàng" }).click();
    await customer.getByRole("link", { name: "Kiểm tra đơn" }).click();
    await customer.getByRole("button", { name: "Kiểm tra giá và tồn kho" }).click();
    await customer.getByRole("button", { name: "Xác nhận đặt món" }).click();
    await expect(customer.getByRole("heading", { name: /^Đơn H-/ })).toBeVisible();
    const id = new URL(customer.url()).searchParams.get("id")!;
    const code = (await customer.getByRole("heading", { name: /^Đơn H-/ }).innerText()).slice(4);
    socket.emit(1);
    socket.emit(1);
    const card = page.getByRole("article", { name: `Đơn ${code}` });
    await expect(card).toHaveCount(1);
    await expect(card.getByText("Đơn mới", { exact: true })).toBeVisible();
    await expect(page.getByText(`Đơn mới ${code}`, { exact: true })).toHaveCount(1);
    const before = fetches;
    socket.emit(1);
    socket.emit(0);
    await expect.poll(async () => {
      await new Promise((resolve) => setTimeout(resolve, 400));
      return fetches;
    }, { timeout: 1000 }).toBe(before);
    await page.screenshot({ path: info.outputPath("orders-desktop.png"), fullPage: true, animations: "disabled" });

    await page.getByLabel("Mã bàn", { exact: true }).fill("B04");
    await page.getByRole("button", { name: "Lọc đơn" }).click();
    await expect(card).toHaveCount(0);
    await page.getByLabel("Mã bàn", { exact: true }).fill("B03");
    await page.getByLabel("Mã đơn", { exact: true }).fill(code.slice(-4));
    await page.getByLabel("Thanh toán", { exact: true }).selectOption("UNPAID");
    await page.getByLabel("Sắp xếp", { exact: true }).selectOption("oldest");
    await page.getByRole("button", { name: "Lọc đơn" }).click();
    await expect(card).toHaveCount(1);
    await fixture.changePrice("Cà phê sữa", 39000);
    await card.getByRole("button", { name: "Xem để tiếp nhận" }).click();
    const detail = page.getByRole("dialog", { name: `Đơn ${code}` });
    await expect(detail.getByText("Lớn · Ít đá")).toBeVisible();
    await expect(detail.getByText(/1 × Thạch cà phê/)).toBeVisible();
    await expect(detail.getByText("Ghi chú · Đem ra bàn")).toBeVisible();
    await expect(detail.getByText(/^40[.\s]000.*trước topping/)).toBeVisible();
    await detail.getByRole("button", { name: "Tiếp nhận đơn" }).click();
    await expect(card.getByText("Đã tiếp nhận", { exact: true })).toBeVisible();
    await expect(customer.getByText("Đã tiếp nhận", { exact: true }).first()).toBeVisible();
    await expect.poll(async () => (await (await customer.request.get(`/api/orders/${id}`)).json()).data.status).toBe("ACCEPTED");
    await expect(customer.getByText("Cập nhật lần cuối", { exact: false })).toBeVisible();
    await expect(customer.getByText("Đã tiếp nhận", { exact: true })).toHaveCount(2, { timeout: 15_000 });
    await customer.screenshot({ path: info.outputPath("tracking-mobile.png"), fullPage: true, animations: "disabled" });
    await page.setViewportSize({ width: 960, height: 1024 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await card.getByRole("button", { name: "Chi tiết đơn" }).click();
    await expect(detail.getByText(/Admin Fixture/)).toBeVisible();
    await page.screenshot({ path: info.outputPath("order-detail-tablet.png"), fullPage: true, animations: "disabled" });
    await detail.getByRole("button", { name: "Đóng" }).click();

    // Do not emit the cancellation notification. The new join must fetch it.
    const origin = new URL(page.url()).origin;
    const cancelled = await page.request.post(`/api/admin/orders/${id}`, {
      headers: { Origin: origin }, data: { expected: "ACCEPTED", target: "CANCELLED", reason: "Khách đổi ý" },
    });
    expect(cancelled.status()).toBe(200);
    const priorTokens = new Set(socket.tokens);
    await expireCookie(page.context());
    const renewed = await page.request.get("/api/admin/orders/realtime");
    expect(renewed.status()).toBe(200);
    expect(priorTokens.has((await renewed.json()).data.token)).toBe(false);
    const beforeReconnect = fetches;
    await socket.joins.at(-1)!.socket.close({ code: 4000, reason: "Test reconnect" });
    await expect.poll(() => socket.joins.length).toBeGreaterThan(1);
    await expect.poll(() => fetches).toBeGreaterThan(beforeReconnect);
    await expect.poll(() => socket.tokens.size, { timeout: 30_000 }).toBeGreaterThan(1);
    await expect(page.getByText("Đã kết nối", { exact: true })).toBeVisible();
    await expect(card).toHaveCount(0);
    await page.getByRole("button", { name: "Lịch sử", exact: true }).click();
    await expect(card.getByText("Đã hủy", { exact: true })).toBeVisible();
    const logoutClosed = socket.closedCount();
    await page.getByRole("button", { name: "Menu tài khoản" }).click();
    await page.getByRole("menuitem", { name: "Đăng xuất" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect.poll(socket.closedCount).toBeGreaterThan(logoutClosed);
    expect((await page.request.get("/api/admin/orders/realtime")).status()).toBe(401);
  } finally {
    await customer.close();
  }
});

test("cashier reads only and warehouse has no access to the employee board or feed", async ({ page }) => {
  await login(page, "cashier");
  expect((await page.request.get("/api/admin/orders")).status()).toBe(200);
  expect((await page.request.get("/api/admin/orders?day=2026-02-30")).status()).toBe(400);
  expect((await page.request.get("/api/admin/orders/realtime", { headers: { "Sec-Fetch-Site": "cross-site" } })).status()).toBe(403);
  const origin = new URL(page.url()).origin;
  const path = "/api/admin/orders/72007b9c-578b-45a0-9069-12002bcb83a5";
  expect((await page.request.post(path, { headers: { Origin: origin }, data: { expected: "PENDING", target: "ACCEPTED" } })).status()).toBe(403);
  await page.getByRole("button", { name: "Menu tài khoản" }).click();
  await page.getByRole("menuitem", { name: "Đăng xuất" }).click();
  await login(page, "warehouse");
  await page.goto("/admin/orders");
  await expect(page.getByText(/không có quyền/i)).toBeVisible();
  expect((await page.request.get("/api/admin/orders")).status()).toBe(403);
  expect((await page.request.get("/api/admin/orders/realtime")).status()).toBe(403);
});
