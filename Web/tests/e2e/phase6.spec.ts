import { expect, test, type Page } from "@playwright/test";
import type { CheckoutRequest, OrderSession } from "../../src/lib/ordering/model";
import { createAuthFixture } from "./auth-fixture";

const auth = createAuthFixture({ catalog: true, ordering: true });
const screenshotStyle = "[data-sonner-toaster] { visibility: hidden; }";
test.beforeAll(() => auth.start());
test.afterAll(() => auth.stop());

async function scan(page: Page, code: string) {
  const path = await auth.qrFor(code);
  await page.goto(path);
  await expect(page).toHaveURL(/\/menu$/);
  await expect(page.getByRole("main").getByText(`Bàn ${code}`, { exact: true }).filter({ visible: true })).toBeVisible();
  return path;
}

async function addTea(page: Page) {
  await page.getByRole("button", { name: "Xem chi tiết Trà đào cam sả" }).click();
  const details = page.getByRole("dialog", { name: "Trà đào cam sả" });
  await expect(details.getByRole("radio")).toHaveCount(0);
  await details.getByRole("button", { name: /Thêm vào giỏ.*50[.\s]000/ }).click();
  await expect(details).toHaveCount(0);
}

test("mobile cart edits configured and plain drinks, reviews repricing, and confirms one unpaid order", async ({ page, browser, baseURL }, testInfo) => {
  test.setTimeout(45_000);
  await page.setViewportSize({ width: 375, height: 812 });
  await scan(page, "B01");
  await addTea(page);

  const coffee = page.getByRole("button", { name: "Tùy chỉnh Cà phê sữa" });
  await coffee.click();
  let details = page.getByRole("dialog", { name: "Cà phê sữa" });
  await details.getByRole("radio", { name: /Lớn.*5[.\s]000/ }).check();
  await details.getByRole("radio", { name: "Ít đá" }).check();
  await details.getByRole("checkbox", { name: /Thạch cà phê/ }).check();
  await details.getByRole("button", { name: "Tăng thạch cà phê" }).click();
  await details.getByRole("button", { name: "Tăng số lượng", exact: true }).click();
  await details.getByLabel("Ghi chú").fill("Mang ra bàn");
  await expect(details.getByRole("button", { name: /Thêm vào giỏ.*104[.\s]000/ })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("tuy-chinh-mobile.png"), animations: "disabled", style: screenshotStyle });
  await details.getByRole("button", { name: /Thêm vào giỏ/ }).click();
  await expect(details).toHaveCount(0);

  await coffee.click();
  await details.getByLabel("Ghi chú").fill("Phần riêng");
  await details.getByRole("button", { name: /Thêm vào giỏ/ }).click();
  await page.getByRole("link", { name: "Xem giỏ hàng" }).click();
  await expect(page).toHaveURL(/\/cart$/);
  await expect(page.getByText("Bàn B01", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("article").filter({ hasText: "Cà phê sữa" })).toHaveCount(2);
  const separate = page.getByRole("article").filter({ hasText: "Phần riêng" });
  await separate.getByRole("button", { name: "Xóa Cà phê sữa" }).click();
  await expect(separate).toHaveCount(0);

  const tea = page.getByRole("article").filter({ hasText: "Trà đào cam sả" });
  await tea.getByRole("button", { name: "Tăng số lượng trà đào cam sả" }).click();
  await expect(tea.getByText(/100[.\s]000/)).toBeVisible();
  await tea.getByRole("button", { name: "Giảm số lượng trà đào cam sả" }).click();
  const custom = page.getByRole("article").filter({ hasText: "Mang ra bàn" });
  await custom.getByRole("button", { name: "Sửa Cà phê sữa" }).click();
  details = page.getByRole("dialog", { name: "Cà phê sữa" });
  await details.getByRole("button", { name: "Giảm thạch cà phê" }).click();
  await details.getByLabel("Ghi chú").fill("Dùng tại bàn");
  await details.getByRole("button", { name: /Lưu thay đổi.*92[.\s]000/ }).click();
  await expect(page.getByText(/^142[.\s]000\s*₫$/).filter({ visible: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.screenshot({ path: testInfo.outputPath("gio-hang-mobile.png"), fullPage: true, animations: "disabled", style: screenshotStyle });

  await page.reload();
  await expect(page.getByText("Ghi chú · Dùng tại bàn")).toBeVisible();
  await page.getByRole("link", { name: "Kiểm tra đơn" }).click();
  await page.getByRole("button", { name: "Kiểm tra giá và tồn kho" }).click();
  await expect(page.getByText("Tổng tiền xác nhận")).toBeVisible();
  await expect(page.getByText(/^142[.\s]000\s*₫$/).filter({ visible: true })).toBeVisible();
  await auth.changePrice("Cà phê sữa", 37000);
  await page.getByRole("button", { name: "Xác nhận đặt món" }).click();
  await expect(page.getByRole("status").filter({ hasText: /Giá đã thay đổi/ })).toBeVisible();
  await expect(page.getByText(/^146[.\s]000\s*₫$/).filter({ visible: true })).toBeVisible();
  expect(await auth.orderCount()).toBe(0);
  await page.screenshot({ path: testInfo.outputPath("xac-nhan-mobile.png"), fullPage: true, animations: "disabled" });

  const submitted = page.waitForRequest((request) => request.method() === "POST" && new URL(request.url()).pathname === "/api/orders");
  await page.getByRole("button", { name: "Xác nhận đặt món" }).click();
  const submission = (await submitted).postDataJSON() as CheckoutRequest;
  await expect(page.getByRole("heading", { name: /^Đơn H-/ })).toBeVisible();
  await expect(page.getByText("Chưa thanh toán", { exact: true })).toBeVisible();
  await expect(page.getByText("Bàn B01", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(page.getByText(/^146[.\s]000\s*₫$/).filter({ visible: true })).toBeVisible();
  const orderUrl = new URL(page.url());
  const id = orderUrl.searchParams.get("id");
  const duplicate = await page.request.post("/api/orders", { data: submission, headers: { Origin: orderUrl.origin } });
  expect(duplicate.status()).toBe(200);
  expect((await duplicate.json()).data.order.id).toBe(id);
  expect(await auth.orderCount()).toBe(1);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: testInfo.outputPath("don-desktop.png"), fullPage: true, animations: "disabled" });

  const other = await browser.newPage({ baseURL });
  try {
    await scan(other, "B02");
    expect((await other.request.get(`/api/orders/${id}`)).status()).toBe(404);
    await other.goto(orderUrl.pathname + orderUrl.search);
    await expect(other.getByRole("main").getByRole("alert")).toContainText("Không tìm thấy đơn");
  } finally {
    await other.close();
  }
});

test("the cart is discarded on table switch, same-table rotation and expiry", async ({ page }) => {
  await scan(page, "B03");
  await addTea(page);
  await page.getByRole("link", { name: "Xem giỏ hàng" }).click();
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.getByRole("button", { name: "Xóa giỏ hàng" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Hủy" }).click();
  await expect(page.getByRole("article")).toHaveCount(1);
  await scan(page, "B04");
  await page.getByRole("link", { name: "Xem giỏ hàng" }).click();
  await expect(page.getByText("Giỏ hàng đang trống")).toBeVisible();

  const original = await scan(page, "B03");
  await addTea(page);
  const rotated = await auth.qrFor("B03");
  await page.goto(original);
  await expect(page.getByRole("status").filter({ hasText: /Phiên của bàn đã đóng/ })).toBeVisible();
  await page.goto(rotated);
  await page.getByRole("link", { name: "Xem giỏ hàng" }).click();
  await expect(page.getByText("Giỏ hàng đang trống")).toBeVisible();

  await page.goto("/menu");
  await addTea(page);
  await page.getByRole("link", { name: "Xem giỏ hàng" }).click();
  await page.getByRole("button", { name: "Xóa giỏ hàng" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Xóa giỏ hàng" }).click();
  await expect(page.getByText("Giỏ hàng đang trống")).toBeVisible();
  await page.goto("/menu");
  await addTea(page);
  await auth.expireTable("B03");
  await page.getByRole("link", { name: "Xem giỏ hàng" }).click();
  await expect(page.getByText("Giỏ hàng đang trống")).toBeVisible();
  expect((await page.request.get("/api/cart/session")).status()).toBe(401);
  expect(await page.evaluate(() => localStorage.getItem("hien-cart-v1"))).toBeNull();
});

test("checkout HTTP enforces QR, origin, request limits and invalid customization", async ({ page }) => {
  const path = await scan(page, "B05");
  const response = await page.request.get("/api/cart/session");
  const { data: session } = await response.json() as { data: OrderSession };
  const origin = new URL(page.url()).origin;
  const { data: menu } = await (await page.request.get("/api/menu")).json();
  const coffee = menu.products.find(({ name }: { name: string }) => name === "Cà phê sữa");
  const input = {
    sessionId: session.id, key: "b265183b-c112-4851-bae1-2ee1860c0a29", quote: null,
    items: [{ productId: coffee.id, variantId: null, quantity: 1, toppings: [], sugar: "NONE", ice: "DEFAULT", note: "" }],
  };
  expect((await page.request.post("/api/orders", { data: input, headers: { Origin: "https://invalid.example" } })).status()).toBe(403);
  expect((await page.request.post("/api/orders", { data: { ...input, padding: "x".repeat(66_000) }, headers: { Origin: origin } })).status()).toBe(400);
  const invalid = await page.request.post("/api/orders", { data: input, headers: { Origin: origin } });
  expect(invalid.status()).toBe(422);
  expect((await invalid.json()).error.code).toBe("INVALID_OPTION");
  expect(await page.evaluate(() => localStorage.getItem("hien-cart-v1"))).not.toContain(new URL(path, "http://localhost").searchParams.get("table"));
  await auth.expireTable("B05");
  expect((await page.request.post("/api/orders", { data: input, headers: { Origin: origin } })).status()).toBe(401);
});
