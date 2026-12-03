import { expect, test } from "@playwright/test";
import { createAuthFixture } from "../e2e/auth-fixture";

const fixture = createAuthFixture({ catalog: true, ordering: true });
test.beforeAll(() => fixture.start());
test.afterAll(() => fixture.stop());

test("touch, hydration and QR ordering across routes on insecure LAN HTTP", async ({ page, request, baseURL }) => {
  const errors: string[] = [];
  const blockedAssets: number[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (/hydration|hydrated/i.test(e.text()) && e.type() === "error") errors.push(e.text());
  });
  page.on("response", (r) => {
    if (new URL(r.url()).pathname.startsWith("/_next/") && r.status() >= 400) blockedAssets.push(r.status());
  });
  const qrPath = await fixture.qrFor("B03");
  const scan = await request.get(qrPath, { maxRedirects: 0 });
  expect(scan.headers()["set-cookie"]?.toLowerCase().includes("samesite=lax")).toBe(true);
  await page.goto(qrPath);
  const table = page.getByRole("main").getByText("Bàn B03", { exact: true }).filter({ visible: true });
  await expect(table).toBeVisible();
  expect(await page.evaluate(() => [isSecureContext, typeof crypto.randomUUID, typeof crypto.getRandomValues]))
    .toEqual([false, "undefined", "function"]);
  const cookie = (await page.context().cookies()).find(({ name }) => name === "hien-table");
  expect(cookie && { httpOnly: cookie.httpOnly, path: cookie.path, secure: cookie.secure })
    .toEqual({ httpOnly: true, path: "/", secure: false });
  const coffee = page.getByRole("article").filter({ hasText: "Cà phê sữa" }).filter({ visible: true });
  await coffee.tap({ position: { x: 20, y: 20 } });
  const dialog = page.getByRole("dialog", { name: "Cà phê sữa" });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Ghi chú").fill("Dùng tại bàn");
  await dialog.getByRole("button", { name: /Thêm vào giỏ/ }).tap();
  await page.getByRole("button", { name: "Xem chi tiết Trà đào cam sả" }).tap();
  await page.getByRole("dialog").getByRole("button", { name: /Thêm vào giỏ/ }).tap();
  await page.getByRole("link", { name: "Xem giỏ hàng" }).tap();
  await expect(page).toHaveURL(/\/cart$/);
  await expect(table).toBeVisible();
  await page.reload();
  await expect(page.getByText("Ghi chú · Dùng tại bàn")).toBeVisible();
  await page.getByRole("link", { name: "Kiểm tra đơn" }).tap();
  await expect(page).toHaveURL(/\/checkout$/);
  await expect(table).toBeVisible();
  await page.getByRole("button", { name: "Kiểm tra giá và tồn kho" }).tap();
  await page.getByRole("button", { name: "Xác nhận đặt món" }).tap();
  await expect(page.getByRole("heading", { name: /^Đơn H-/ })).toBeVisible();
  await expect(table).toBeVisible();
  await page.getByRole("button", { name: "QR mô phỏng", exact: true }).tap();
  await expect(page.getByText("QR mô phỏng · Không thanh toán được")).toBeVisible();
  await page.getByRole("button", { name: "Mô phỏng thành công" }).tap();
  const receipt = page.getByRole("heading", { name: "Xác nhận thanh toán" });
  await expect(receipt).toHaveCount(1);
  await expect(page.getByText("Đã thanh toán", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Hóa đơn nội bộ" })).toHaveCount(0);
  const orderId = new URL(page.url()).searchParams.get("id");
  const [refreshed] = await Promise.all([
    page.waitForResponse((response) => new URL(response.url()).pathname === "/api/orders/" + orderId
      && response.request().method() === "GET" && response.ok()),
    page.getByRole("button", { name: "Làm mới trạng thái" }).tap(),
  ]);
  expect((await refreshed.json()).data.payment.entries).toHaveLength(1);
  await expect(receipt).toHaveCount(1);
  expect(errors).toEqual([]);
  expect(blockedAssets).toEqual([]);
  // An explicit Origin exercises Next's dev asset guard even on browsers
  // which omit Origin for same-site GET requests.
  const script = await page.locator('script[src*="/_next/"]').first().getAttribute("src");
  expect((await page.request.get(script!, { headers: { Origin: baseURL! } })).status()).toBe(200);
  expect((await page.request.get(script!, { headers: { Origin: "http://untrusted.invalid" } })).status()).toBe(403);
});

test("a stalled session check times out and retry recovers the same cart", async ({ page }) => {
  await page.goto(await fixture.qrFor("B04"));
  await page.getByRole("button", { name: "Xem chi tiết Trà đào cam sả" }).tap();
  await page.getByRole("dialog").getByRole("button", { name: /Thêm vào giỏ/ }).tap();
  await page.route("**/api/cart/session", () => { /* Simulate a network request that never responds. */ });
  await page.goto("/cart");
  const retry = page.getByRole("button", { name: "Thử lại kết nối" });
  await expect(retry).toBeVisible();
  await expect(page.getByText("Đang kiểm tra phiên bàn…")).toHaveCount(0);
  await page.unroute("**/api/cart/session");
  await retry.tap();
  await expect(page.getByRole("article").filter({ hasText: "Trà đào cam sả" })).toBeVisible();
  await expect(page.getByText("Bàn B04", { exact: true }).filter({ visible: true })).toBeVisible();
});

test("a public table label cannot authorize ordering during an RPC outage", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { get() { throw new DOMException("Denied", "SecurityError"); } });
  });
  fixture.setSessionRpcAvailable(false);
  try {
    await page.goto(await fixture.qrFor("B05"));
    await page.getByRole("button", { name: "Xem chi tiết Trà đào cam sả" }).tap();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("alert")).toBeVisible();
    await expect(dialog.getByRole("button", { name: /Thêm vào giỏ/ })).toHaveCount(0);
    await dialog.getByRole("button", { name: "Xong" }).tap();
    await page.getByRole("link", { name: "Xem giỏ hàng" }).tap();
    await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
    await expect(page.getByText("Bàn B05", { exact: true }).filter({ visible: true })).toBeVisible();
    const response = await page.request.get("/api/cart/session");
    expect(response.status()).toBe(503);
    expect(await response.json()).toEqual({ tableCode: "B05", error: { code: "UNAVAILABLE", message: expect.any(String) } });
  } finally {
    fixture.setSessionRpcAvailable(true);
  }
  await page.getByRole("button", { name: "Thử lại kết nối" }).tap();
  await page.getByRole("link", { name: "Xem thực đơn" }).tap();
  await page.getByRole("button", { name: "Xem chi tiết Trà đào cam sả" }).tap();
  await page.getByRole("dialog").getByRole("button", { name: /Thêm vào giỏ/ }).tap();
  await page.getByRole("link", { name: "Xem giỏ hàng" }).tap();
  await expect(page.getByRole("article").filter({ hasText: "Trà đào cam sả" })).toBeVisible();
});

test("size, sugar, ice and two toppings survive editing and checkout", async ({ page }, testInfo) => {
  await fixture.enableCustomizationDemo();
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto(await fixture.qrFor("B06"));
  await page.getByRole("button", { name: "Tùy chỉnh Matcha Latte" }).tap();
  const dialog = page.getByRole("dialog", { name: "Matcha Latte" });
  await expect(dialog.getByText(/Matcha đánh mịn cùng sữa tươi/)).toBeVisible();
  await expect(dialog.getByRole("radio", { name: "S Giá gốc" })).toBeChecked();
  await expect(dialog.getByRole("radio", { name: "100%" })).toBeChecked();
  await expect(dialog.getByRole("radio", { name: "Đá thường" })).toBeChecked();
  await dialog.getByRole("radio", { name: /^L .*10[.\s]000/ }).tap();
  await expect(dialog.getByRole("button", { name: /Thêm vào giỏ.*55[.\s]000/ })).toBeInViewport();
  await dialog.getByRole("radio", { name: /^M .*5[.\s]000/ }).tap();
  await dialog.getByRole("radio", { name: "30%" }).tap();
  await dialog.getByRole("radio", { name: "Không đá" }).tap();
  await dialog.getByRole("checkbox", { name: /Trân châu/ }).tap();
  await dialog.getByRole("checkbox", { name: /Kem sữa/ }).tap();
  await dialog.getByLabel("Ghi chú").fill("Mang ra bàn");
  await dialog.getByRole("button", { name: "Tăng số lượng", exact: true }).tap();
  const add = dialog.getByRole("button", { name: /Thêm vào giỏ.*130[.\s]000/ });
  await expect(add).toBeInViewport();
  await page.screenshot({ path: testInfo.outputPath("phase61-mobile.png"), animations: "disabled" });
  await add.tap();
  await page.getByRole("link", { name: "Xem giỏ hàng" }).tap();
  await expect(page.getByText("M · Đường thêm 30% · Không đá", { exact: true })).toBeVisible();
  await expect(page.getByText(/1 × Trân châu/)).toBeVisible();
  await expect(page.getByText(/1 × Kem sữa/)).toBeVisible();
  await page.getByRole("button", { name: "Sửa Matcha Latte" }).tap();
  await expect(dialog.getByRole("radio", { name: "30%" })).toBeChecked();
  await expect(dialog.getByRole("radio", { name: "Không đá" })).toBeChecked();
  await expect(dialog.getByRole("checkbox", { name: /Kem sữa/ })).toBeChecked();
  await dialog.getByRole("radio", { name: "70%" }).tap();
  await dialog.getByRole("button", { name: /Lưu thay đổi.*130[.\s]000/ }).tap();
  await page.getByRole("link", { name: "Kiểm tra đơn" }).tap();
  await page.getByRole("button", { name: "Kiểm tra giá và tồn kho" }).tap();
  await page.getByRole("button", { name: "Xác nhận đặt món" }).tap();
  await expect(page.getByRole("heading", { name: /^Đơn H-/ })).toBeVisible();
  await expect(page.getByText("M · Đường thêm 70% · Không đá", { exact: true })).toBeVisible();
  await expect(page.getByText(/1 × Trân châu/)).toBeVisible();
  await expect(page.getByText(/1 × Kem sữa/)).toBeVisible();
  await expect(page.getByText(/^130[.\s]000\s*₫$/)).toHaveCount(2);
});
