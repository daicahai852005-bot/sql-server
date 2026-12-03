import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { createAuthFixture, fixturePassword } from "./auth-fixture";

const fixture = createAuthFixture({ catalog: true, ordering: true });
test.beforeAll(() => fixture.start());
test.afterAll(() => fixture.stop());
test.setTimeout(90_000);
test.use({ actionTimeout: 15_000 });

async function signIn(page: Page, role: string) {
  await page.goto("/login");
  await page.getByLabel("Email công việc").fill(`${role}@example.test`);
  await page.getByLabel("Mật khẩu").fill(fixturePassword);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

test("staff completes a paid order and the customer and cashier see its historical invoice", async ({
  page, browser, request, baseURL, ignoreHTTPSErrors,
}, info) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const customer = await browser.newPage({ baseURL, ignoreHTTPSErrors, viewport: { width: 390, height: 844 } });
  const cashier = await browser.newPage({ baseURL, ignoreHTTPSErrors });
  const manager = await browser.newPage({ baseURL, ignoreHTTPSErrors, viewport: { width: 1440, height: 900 } });
  const headers = { Origin: baseURL! };
  try {
    const qr = await fixture.qrFor("B09");
    const scan = await request.get(qr, { maxRedirects: 0 });
    expect(scan.status()).toBe(303);
    expect(scan.headers()["set-cookie"]).toMatch(/^__Host-hien-table=.*;\s*SameSite=Lax(?:;|$)/i);
    await customer.goto(qr);
    await expect(customer.getByRole("main").getByText("Bàn B09", { exact: true }).filter({ visible: true })).toBeVisible();
    const tableCookie = (await customer.context().cookies()).find(({ name }) => name === "__Host-hien-table");
    expect(tableCookie).toMatchObject({ httpOnly: true, secure: true, path: "/" });
    expect(tableCookie?.expires).toBeGreaterThan(Date.now() / 1000);
    expect(await customer.evaluate(() => document.cookie)).not.toContain("__Host-hien-table");
    await customer.getByRole("button", { name: "Tùy chỉnh Cà phê sữa" }).click();
    await customer.getByRole("dialog").getByRole("button", { name: /Thêm vào giỏ/ }).click();
    await customer.getByRole("link", { name: "Xem giỏ hàng" }).click();
    await customer.getByRole("link", { name: "Kiểm tra đơn" }).click();
    await customer.getByRole("button", { name: "Kiểm tra giá và tồn kho" }).click();
    await customer.getByRole("button", { name: "Xác nhận đặt món" }).click();
    const heading = customer.getByRole("heading", { name: /^Đơn H-/ });
    await expect(heading).toBeVisible();
    const title = await heading.innerText();
    const code = title.replace("Đơn ", "");
    const id = new URL(customer.url()).searchParams.get("id");
    const path = `/api/admin/orders/${id}`;
    const complete = { expected: "SERVED", target: "COMPLETED" };

    await signIn(page, "staff");
    const advance = (expected: string, target: string) => page.request.post(path, { headers, data: { expected, target } });
    expect((await advance("PENDING", "ACCEPTED")).status()).toBe(200);
    await customer.getByRole("button", { name: "QR mô phỏng", exact: true }).click();
    await customer.getByRole("button", { name: "Mô phỏng thành công" }).click();
    await expect(customer.getByRole("heading", { name: "Xác nhận thanh toán" })).toBeVisible();
    await expect(customer.getByRole("heading", { name: "Hóa đơn nội bộ" })).toHaveCount(0);
    for (const [expected, target] of [["ACCEPTED", "PREPARING"], ["PREPARING", "READY"], ["READY", "SERVED"]]) {
      expect((await advance(expected, target)).status()).toBe(200);
    }
    const lastStep = customer.getByRole("listitem").filter({ hasText: /^Hoàn thành$/ });
    await expect(lastStep.locator("svg.lucide-circle")).toBeVisible();

    await signIn(cashier, "cashier");
    expect((await cashier.request.post(path, { headers, data: complete })).status()).toBe(403);
    expect((await cashier.request.get("/api/admin/reports?type=profit")).status()).toBe(403);
    await page.goto("/admin/orders");
    await page.getByRole("article", { name: title }).getByRole("button", { name: "Chi tiết đơn" }).click();
    await page.getByRole("button", { name: "Hoàn thành đơn", exact: true }).click();
    const confirmation = page.getByRole("alertdialog");
    await expect(confirmation).toContainText("phát hành hóa đơn nội bộ");
    const committed = page.waitForResponse((response) => response.url().endsWith(path) && response.request().method() === "POST");
    await confirmation.getByRole("button", { name: "Xác nhận hoàn thành" }).click();
    expect((await committed).status()).toBe(200);
    await expect(confirmation).toHaveCount(0);
    expect((await advance("SERVED", "COMPLETED")).status()).toBe(200);
    await expect(customer.getByRole("heading", { name: "Hóa đơn nội bộ" })).toBeVisible({ timeout: 20_000 });
    await expect(lastStep).toHaveAttribute("aria-current", "step");
    await expect(lastStep.locator("svg.lucide-check")).toBeVisible();
    await expect(customer.getByText("HD-" + code, { exact: false })).toBeVisible();
    await expect(customer.getByRole("heading", { name: "Xác nhận thanh toán" })).toHaveCount(1);

    await cashier.goto("/admin/invoices?mode=demo");
    const invoice = cashier.getByRole("link", { name: "HD-" + code, exact: true });
    await expect(invoice).toHaveCount(1);
    await invoice.click();
    await expect(cashier.getByRole("heading", { name: title })).toBeVisible();
    await expect(cashier.getByText("Thanh toán mô phỏng", { exact: true })).toBeVisible();
    const stillOriginal = await cashier.getByText("Tổng hóa đơn").locator("..").innerText();
    expect(stillOriginal).toContain("35.000");

    await cashier.goto("/admin/orders");
    await cashier.getByRole("button", { name: "Lịch sử", exact: true }).click();
    await cashier.getByRole("article", { name: title }).getByRole("button", { name: "Chi tiết đơn" }).click();
    const detail = cashier.getByRole("dialog");
    await expect(detail.getByRole("button", { name: "Hoàn tiền và hủy đơn", exact: true })).toHaveCount(0);
    await detail.getByRole("button", { name: "Hoàn tiền", exact: true }).click();
    await detail.getByLabel("Số tiền hoàn (VND)").fill("5000");
    await detail.getByLabel("Lý do hoàn tiền").fill("Hoàn thử sau hoàn thành");
    await detail.getByLabel("Tôi xác nhận hoàn tiền mô phỏng.").check();
    await detail.getByRole("button", { name: "Xác nhận hoàn tiền", exact: true }).click();
    await expect(detail.getByRole("heading", { name: "Xác nhận hoàn tiền" })).toBeVisible();

    await cashier.goto("/admin/invoices?mode=demo");
    await cashier.getByRole("link", { name: "HD-" + code, exact: true }).click();
    await expect(cashier.getByRole("heading", { name: "Chứng từ điều chỉnh" })).toBeVisible();
    await expect(cashier.getByText("Hoàn thử sau hoàn thành")).toBeVisible();
    await expect(cashier.getByText("Tổng hóa đơn").locator("..")).toContainText("35.000");
    await cashier.screenshot({ path: info.outputPath("invoice-with-adjustment.png"), animations: "disabled" });
    await signIn(manager, "manager");
    await manager.goto("/admin/profit?mode=demo");
    await expect(manager.getByRole("row").filter({ hasText: "Giảm trừ doanh thu" })).toContainText("5.000");
    const demo = await manager.request.get("/api/admin/reports?type=profit&mode=demo");
    expect((await demo.json()).data.summary).toMatchObject({ collected: "35000", refunded: "5000",
      revenue: "35000", adjustments: "5000", netRevenue: "30000", expenses: "0", operatingPayments: "0" });
    await manager.screenshot({ path: info.outputPath("accounting-desktop.png"), animations: "disabled" });
  } finally {
    await Promise.all([customer.close(), cashier.close(), manager.close()]);
  }
});

test("accountant compares demo and actual cash, enters expense and disbursement, and exports source rows", async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, "accountant");
  await page.goto("/admin/expenses");
  await page.locator("summary").filter({ hasText: "Ghi nhận chi phí vận hành" }).click();
  await page.getByLabel("Nhóm chi phí").fill("Điện nước");
  await page.getByLabel("Số tiền (VND)").fill("12000");
  await page.getByLabel("Diễn giải").fill('=2+2, "kiểm thử CSV"');
  await page.getByRole("button", { name: "Ghi nhận chi phí", exact: true }).click();
  const expense = page.getByRole("row").filter({ hasText: "Điện nước" });
  await expect(expense).toContainText("12.000");
  const code = (await expense.getByText(/^CP-/).innerText()).trim();
  expect(code).toMatch(/^CP-[a-f\d-]+$/);

  await page.goto("/admin/cash-payments");
  await page.locator("summary").filter({ hasText: "Ghi phiếu chi" }).click();
  await page.getByLabel("Nghiệp vụ").selectOption("OPERATING_PAYMENT");
  await page.getByLabel("Mã phiếu nhập hoặc mã chi phí").fill(code);
  await page.getByLabel("Số tiền (VND)").fill("8000");
  await page.getByLabel("Tôi xác nhận khoản tiền này đã được chi trả.").check();
  await page.getByRole("button", { name: "Ghi phiếu chi", exact: true }).click();
  await expect(page.getByRole("row").filter({ hasText: "Chi trả vận hành" })).toContainText("8.000");

  await page.goto("/admin/profit");
  await expect(page.getByRole("heading", { name: "Dòng tiền thực tế" })).toBeVisible();
  await expect(page.getByText("Chi phí vận hành", { exact: true }).filter({ hasNot: page.locator("a") }).first()).toBeVisible();
  const actual = await page.request.get("/api/admin/reports?type=profit");
  expect(actual.status()).toBe(200);
  expect((await actual.json()).data.summary).toMatchObject({ collected: "0", expenses: "12000", operatingPayments: "8000", netCash: "-8000" });
  const csv = await page.request.get(await page.getByRole("link", { name: "Xuất CSV" }).getAttribute("href") ?? "");
  expect(csv.status()).toBe(200);
  expect(csv.headers()["content-type"]).toContain("text/csv");
  expect(await csv.text()).toContain(`"'=2+2, ""kiểm thử CSV"""`);
  expect(await csv.text()).toContain(code);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  for (const label of ["Từ ngày", "Đến ngày"]) {
    expect((await page.getByLabel(label).boundingBox())?.width).toBeGreaterThanOrEqual(130);
  }
  const amount = page.getByRole("row").filter({ hasText: "Chi trả vận hành" }).getByRole("cell").last();
  await amount.scrollIntoViewIfNeeded();
  await expect(amount).toBeInViewport();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: info.outputPath("accounting-mobile.png"), animations: "disabled", fullPage: true });

  await page.getByLabel("Phạm vi").selectOption("demo");
  await page.getByRole("button", { name: "Lọc", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Thu chi mô phỏng" })).toBeVisible();
  const demo = await page.request.get("/api/admin/reports?type=profit&mode=demo");
  expect((await demo.json()).data.summary).toMatchObject({ expenses: "0", operatingPayments: "0" });
  expect((await page.request.post("/api/admin/vouchers", { headers: { Origin: "http://other.example.test" }, data: {
    key: randomUUID(), kind: "OPERATING_PAYMENT", code, amount: "1", confirmed: true,
  } })).status()).toBe(403);
});
