import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { createAuthFixture, fixturePassword } from "./auth-fixture";

const fixture = createAuthFixture({ catalog: true, ordering: true });
test.beforeAll(() => fixture.start());
test.afterAll(() => fixture.stop());
test.setTimeout(60_000);

async function signIn(page: Page, role: string) {
  await page.goto("/login");
  await page.getByLabel("Email công việc").fill(`${role}@example.test`);
  await page.getByLabel("Mật khẩu").fill(fixturePassword);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

test("warehouse manages a supplier and posts a converted receipt through the mobile admin UI", async ({ page, baseURL }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, "warehouse");
  await page.goto("/admin/suppliers");
  await page.getByRole("button", { name: "Thêm nhà cung cấp" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Mã", { exact: true }).fill("NCC-PHASE9");
  await dialog.getByLabel("Tên", { exact: true }).fill("Nhà cung cấp kiểm thử");
  await dialog.getByRole("button", { name: "Lưu thông tin" }).click();
  await expect(page.getByText("NCC-PHASE9", { exact: true })).toBeVisible();

  await page.goto("/admin/purchases");
  await page.getByRole("button", { name: "Tạo phiếu nhập" }).click();
  await dialog.getByLabel("Nhà cung cấp", { exact: true }).selectOption({ label: "Nhà cung cấp kiểm thử" });
  await dialog.getByLabel("Nguyên liệu dòng 1").selectOption({ label: "Cà phê · g" });
  await dialog.getByLabel("Đơn vị nhập dòng 1").selectOption("kg");
  await dialog.getByLabel("Số lượng dòng 1 (kg)", { exact: true }).fill("0,5");
  await dialog.getByLabel("Đơn giá VND dòng 1").fill("400000");
  await dialog.screenshot({ path: info.outputPath("purchase-draft-mobile.png"), animations: "disabled" });
  await dialog.getByRole("button", { name: "Lưu phiếu nháp" }).click();
  await expect(page).toHaveURL(/\/admin\/purchases\?id=/);
  await expect(page.getByText("Nháp", { exact: true })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "Cà phê" })).toContainText("500");
  await expect(page.getByRole("row").filter({ hasText: "Cà phê" })).toContainText("400");
  await expect(page.getByRole("row").filter({ hasText: "Cà phê" })).toContainText("200.000");
  const id = new URL(page.url()).searchParams.get("id");
  const code = await page.getByRole("heading", { level: 1 }).innerText();
  await page.getByRole("button", { name: "Ghi sổ nhập kho" }).click();
  await dialog.getByRole("button", { name: "Xác nhận nhập kho" }).click();
  await expect(page.getByText("Đã nhập kho", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sửa phiếu nháp" })).toHaveCount(0);
  const repeated = await page.request.post("/api/admin/inventory", {
    headers: { Origin: baseURL! }, data: { action: "postPurchase", row: { id, revision: 1 } },
  });
  expect(repeated.status()).toBe(200);
  await page.goto("/admin/stock-movements");
  await expect(page.getByRole("link", { name: code })).toHaveCount(1);
  await page.getByRole("link", { name: code }).click();
  await expect(page.getByRole("heading", { name: code })).toBeVisible();

  await page.goto("/admin/ingredients");
  const row = page.getByRole("row").filter({ has: page.getByText("CF", { exact: true }) });
  await expect(row).toContainText("1.500");
  await expect(row).toContainText("266,66666667");
  await row.getByRole("button", { name: "Kiểm kê Cà phê" }).click();
  await dialog.getByLabel("Lượng thực đếm (g)").fill("1499");
  await dialog.getByLabel("Lý do", { exact: true }).fill("Kiểm đếm cuối ca");
  await dialog.getByRole("button", { name: "Ghi điều chỉnh" }).click();
  await expect(row).toContainText("1.499");
  await row.getByRole("link", { name: "Lịch sử" }).click();
  await expect(page.getByText("Kiểm đếm cuối ca")).toBeVisible();
  await page.goto("/admin/inventory-report");
  await expect(page.getByRole("row").filter({ hasText: "CF · g" })).toContainText("Khớp");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("manager edits a recipe, staff prepares a paid QR order, and cashier cannot access inventory", async ({ page, browser, baseURL }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, "manager");
  await page.goto("/admin/recipes");
  const recipe = page.getByRole("row").filter({ hasText: /Cà phê sữa.*Cỡ mặc định/ });
  await recipe.getByRole("button", { name: "Sửa định lượng" }).click();
  const recipeDialog = page.getByRole("dialog");
  await recipeDialog.getByLabel(/Số lượng dòng 1/).fill("37");
  await recipeDialog.getByRole("button", { name: "Lưu định lượng" }).click();
  await expect(recipe).toContainText("v2");
  await expect(recipe).toContainText("37");
  await page.screenshot({ path: info.outputPath("recipes-desktop.png"), animations: "disabled" });
  await page.goto("/admin/purchases");
  await expect(page.getByText("DEMO-OPENING")).toBeVisible();
  await expect(page.getByRole("button", { name: "Tạo phiếu nhập" })).toHaveCount(0);
  expect((await page.request.post("/api/admin/inventory", { headers: { Origin: baseURL! },
    data: { action: "supplier", row: { code: "DENIED", name: "Denied", active: true } },
  })).status()).toBe(403);

  const customer = await browser.newPage({ baseURL });
  const staff = await browser.newPage({ baseURL });
  const cashier = await browser.newPage({ baseURL });
  try {
    await customer.goto(await fixture.qrFor("B09"));
    await customer.getByRole("button", { name: "Tùy chỉnh Cà phê sữa" }).click();
    await customer.getByRole("dialog").getByRole("button", { name: /Thêm vào giỏ/ }).click();
    await customer.getByRole("link", { name: "Xem giỏ hàng" }).click();
    await customer.getByRole("link", { name: "Kiểm tra đơn" }).click();
    await customer.getByRole("button", { name: "Kiểm tra giá và tồn kho" }).click();
    await customer.getByRole("button", { name: "Xác nhận đặt món" }).click();
    const order = customer.getByRole("heading", { name: /^Đơn H-/ });
    await expect(order).toBeVisible();
    const orderName = await order.innerText();
    const orderId = new URL(customer.url()).searchParams.get("id");
    const path = `/api/admin/orders/${orderId}`;
    const preparation = { expected: "ACCEPTED", target: "PREPARING" };

    await signIn(staff, "staff");
    const transition = (data: object) => staff.request.post(path, { headers: { Origin: baseURL! }, data });
    expect((await transition({ expected: "PENDING", target: "ACCEPTED" })).status()).toBe(200);
    const unpaid = await transition(preparation);
    expect(unpaid.status()).toBe(409);
    expect((await unpaid.json()).error.code).toBe("PAYMENT_REQUIRED");
    await customer.getByRole("button", { name: "QR mô phỏng", exact: true }).click();
    expect((await customer.request.post(`/api/orders/${orderId}/payment`, { headers: { Origin: baseURL! },
      data: { method: "DEMO_QR", outcome: "success", key: randomUUID() },
    })).status()).toBe(200);
    await staff.goto("/admin/orders");
    const card = staff.getByRole("article", { name: orderName });
    await card.getByRole("button", { name: "Chi tiết đơn" }).click();
    await staff.getByRole("button", { name: "Bắt đầu pha chế" }).click();
    const confirm = staff.getByRole("alertdialog");
    await expect(confirm).toContainText("Nguyên liệu đang giữ");
    await confirm.getByRole("button", { name: "Xác nhận xuất kho" }).click();
    await expect(card.getByText("Đang pha chế", { exact: true })).toBeVisible();
    expect((await transition(preparation)).status()).toBe(200);
    await page.goto("/admin/stock-movements");
    const issues = page.getByRole("row").filter({ hasText: orderName.replace("Đơn ", "") });
    await expect(issues).toHaveCount(5);
    await expect(issues.first()).toContainText("Xuất pha chế");

    await signIn(cashier, "cashier");
    await expect(cashier.getByRole("navigation", { name: "Điều hướng quản trị" }).getByRole("link", { name: "Nguyên liệu" })).toHaveCount(0);
    await cashier.goto("/admin/ingredients");
    await expect(cashier.getByRole("heading", { name: "Không có quyền truy cập" })).toBeVisible();
    expect((await cashier.request.post(path, { headers: { Origin: baseURL! }, data: preparation })).status()).toBe(403);
  } finally {
    await Promise.all([customer.close(), staff.close(), cashier.close()]);
  }
});
