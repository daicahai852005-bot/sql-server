import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { createAuthFixture, fixturePassword } from "./auth-fixture";

const auth = createAuthFixture({ catalog: true });
const screenshotStyle = "[data-sonner-toaster] { visibility: hidden; }";
test.beforeAll(() => auth.start());
test.afterAll(() => auth.stop());

async function signIn(page: Page, role = "manager") {
  await page.goto("/login");
  await page.getByLabel("Email công việc").fill(`${role}@example.test`);
  await page.getByLabel("Mật khẩu").fill(fixturePassword);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();
}

test("a drink with no configurable options has a clickable photo and details on desktop and mobile", async ({ page }, testInfo) => {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/menu");
    await page.getByRole("tab", { name: "Trà", exact: true }).click();
    const card = page.getByRole("article").filter({ has: page.getByRole("heading", { name: "Trà đào cam sả" }) });
    const trigger = card.getByRole("button", { name: "Xem chi tiết Trà đào cam sả" });
    const photo = card.locator("img");
    await expect(photo).toBeVisible();
    await expect(photo).toHaveAttribute("src", /tra-dao\.webp/);
    expect(await photo.evaluate(async (image: HTMLImageElement) => {
      await image.decode();
      return image.naturalWidth;
    })).toBeGreaterThan(0);
    await card.click({ position: { x: 30, y: 30 } });

    const details = page.getByRole("dialog", { name: "Trà đào cam sả" });
    await expect(details).toBeVisible();
    await expect(details.getByText(/50[.\s]000/)).toBeVisible();
    const detailPhoto = details.getByRole("img", { name: "Trà đào cam sả" });
    await expect(detailPhoto).toBeVisible();
    await detailPhoto.evaluate((image: HTMLImageElement) => image.decode());
    await expect(details.getByRole("radio")).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath(`chi-tiet-${viewport.width}.png`), animations: "disabled" });
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
    await trigger.press("Enter");
    await expect(details).toBeVisible();
    await details.getByRole("button", { name: "Xong" }).click();
    await expect(details).toHaveCount(0);
  }
});

test("manager can manage category and product details, pricing, photos and options", async ({ page, browser, baseURL }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page);
  await page.goto("/admin/categories");
  await page.getByRole("button", { name: "Thêm danh mục" }).click();
  let editor = page.getByRole("dialog");
  await editor.getByLabel("Tên", { exact: true }).fill("Đặc sản tháng");
  await editor.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(page.getByRole("cell", { name: "Đặc sản tháng", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Sửa Đặc sản tháng" }).click();
  await editor.getByLabel("Tên", { exact: true }).fill("Đặc sản của Hiên");
  await editor.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(page.getByRole("cell", { name: "Đặc sản của Hiên", exact: true })).toBeVisible();

  await page.goto("/admin/toppings");
  await page.getByRole("button", { name: "Thêm topping" }).click();
  await editor.getByLabel("Tên", { exact: true }).fill("Thạch đường đen");
  await editor.getByLabel("Giá (₫)").fill("8000");
  await editor.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(page.getByRole("cell", { name: "Thạch đường đen", exact: true })).toBeVisible();

  await page.goto("/admin/products");
  await page.getByRole("button", { name: "Thêm đồ uống" }).click();
  await editor.getByLabel("Tên", { exact: true }).fill("Cà phê kem dừa");
  await editor.getByLabel("Danh mục", { exact: true }).selectOption({ label: "Đặc sản của Hiên" });
  await editor.getByLabel("Mô tả").fill("Cà phê phin với kem dừa.");
  await editor.getByLabel("Giá (₫)").fill("-1000");
  await editor.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(editor.getByText(/Giá phải là số nguyên VND không âm/)).toBeVisible();
  await editor.getByLabel("Giá (₫)").fill("49000");
  await editor.getByLabel("Thạch đường đen").check();
  const file = editor.getByLabel(/Tải ảnh JPEG/);
  await file.setInputFiles({ name: "fake.png", mimeType: "image/png", buffer: Buffer.from("not a PNG") });
  await editor.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(editor.getByText(/Không đọc được nội dung ảnh/)).toBeVisible();
  await file.setInputFiles("public/images/hien/ca-phe-sua.webp");
  await editor.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(page.getByRole("cell", { name: "Cà phê kem dừa", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Kích cỡ Cà phê kem dừa" }).click();
  await editor.getByRole("button", { name: "Thêm kích cỡ" }).click();
  await editor.getByLabel("Tên", { exact: true }).fill("Cỡ lớn");
  await editor.getByLabel("Phụ thu (₫)").fill("6000");
  await editor.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(editor.getByText(/Cỡ lớn/)).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Sửa Cà phê kem dừa" }).click();
  await editor.getByLabel("Giá (₫)").fill("51000");
  await editor.getByLabel("Tình trạng phục vụ").selectOption("false");
  await editor.getByRole("button", { name: "Lưu thay đổi" }).click();
  const productRow = page.getByRole("row").filter({ hasText: "Cà phê kem dừa" });
  await expect(productRow.getByText("Tạm hết")).toBeVisible();
  await expect(productRow.getByText(/51[.\s]000/)).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("do-uong.png"), animations: "disabled", style: screenshotStyle });

  const guest = await browser.newPage({ baseURL, viewport: { width: 375, height: 812 } });
  try {
    await guest.goto("/menu");
    await guest.getByRole("searchbox", { name: "Tìm món" }).fill("ca phe kem dua");
    const card = guest.getByRole("article").filter({ hasText: "Cà phê kem dừa" });
    await expect(card.getByText("Cà phê phin với kem dừa.")).toBeVisible();
    await expect(card.getByText("Tạm hết")).toBeVisible();
    await card.locator("img").evaluate((image: HTMLImageElement) => image.decode());
    await card.getByRole("button", { name: "Tùy chỉnh Cà phê kem dừa" }).click();
    const customization = guest.getByRole("dialog");
    await expect(customization.getByRole("radio", { name: /Cỡ lớn.*Tạm hết/ })).toBeDisabled();
    await expect(customization.getByRole("checkbox", { name: /Thạch đường đen.*Tạm hết/ })).toBeDisabled();
    await customization.getByRole("button", { name: "Xong" }).click();
    await guest.getByRole("searchbox", { name: "Tìm món" }).clear();
    await guest.getByRole("heading", { name: "Thực đơn", exact: true }).click();
    expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    await guest.screenshot({ path: testInfo.outputPath("thuc-don-di-dong.png"), animations: "disabled" });
    const publicResponse = await guest.request.get("/api/menu");
    expect(publicResponse.status()).toBe(200);
    expect(publicResponse.headers()["cache-control"]).toContain("no-store");
    const body = await publicResponse.json();
    expect(body.data.products).toEqual(expect.arrayContaining([expect.objectContaining({
      name: "Cà phê kem dừa", price: "51000", available: false,
      image: expect.stringMatching(/\/storage\/v1\/object\/public\/menu-images\/[a-f0-9-]+\.webp$/),
    })]));
    expect(JSON.stringify(body)).not.toMatch(/token_hash|supplier|cost|ingredient/i);

    await page.getByRole("button", { name: "Sửa Cà phê kem dừa" }).click();
    editor = page.getByRole("dialog", { name: "Sửa đồ uống" });
    await editor.getByLabel("Trạng thái").selectOption("false");
    await editor.getByRole("button", { name: "Lưu thay đổi" }).click();
    await expect(editor.getByText(/Xác nhận việc ngừng hoạt động trước khi lưu/)).toBeVisible();
    await editor.getByLabel("Xác nhận ngừng hoạt động.").check();
    await editor.getByRole("button", { name: "Lưu thay đổi" }).click();
    await expect(productRow.getByText("Đã ngừng")).toBeVisible();
    await guest.reload();
    await expect(guest.getByRole("searchbox", { name: "Tìm món" })).toBeVisible();
    await expect(guest.getByRole("heading", { name: "Cà phê kem dừa" })).toHaveCount(0);
  } finally {
    await guest.close();
  }
});

test("manager issues a downloadable QR and rotates, expires and closes table sessions", async ({ page, browser, baseURL }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page);
  await page.goto("/admin/tables");
  await page.getByRole("button", { name: "Thêm bàn" }).click();
  const editor = page.getByRole("dialog", { name: "Thêm bàn" });
  await editor.getByLabel("Mã bàn").fill("hien-12");
  await editor.getByRole("button", { name: "Lưu thay đổi" }).click();
  const table = page.getByRole("row").filter({ has: page.getByRole("cell", { name: "HIEN-12", exact: true }) });
  await expect(table).toBeVisible();
  await page.getByRole("searchbox", { name: "Tìm mã bàn" }).fill("hien-12");
  await table.getByRole("button", { name: "Mở phiên" }).click();
  const qr = page.getByRole("dialog", { name: "Mã QR bàn HIEN-12" });
  const link = qr.getByLabel("Đường dẫn thực đơn");
  const first = new URL(await link.inputValue());
  expect(first.origin).toBe("https://hien.example.test");
  expect(first.pathname).toBe("/menu");
  expect(first.searchParams.get("table")).toMatch(/^[A-Za-z0-9_-]{43}$/);
  await expect(qr.getByRole("img", { name: "Mã QR bàn HIEN-12" })).toBeVisible();
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await qr.getByRole("button", { name: "Sao chép" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(first.href);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    qr.getByRole("link", { name: "Tải PNG" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("hien-ca-phe-HIEN-12.png");
  const png = await readFile((await download.path())!);
  expect(png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  await page.screenshot({ path: testInfo.outputPath("the-qr.png"), animations: "disabled", style: screenshotStyle });
  await page.emulateMedia({ media: "print" });
  await expect(qr.getByText("Hiên Cà Phê", { exact: true })).toBeVisible();
  await expect(link).toBeHidden();
  await page.emulateMedia({ media: "screen" });
  await page.keyboard.press("Escape");
  await expect(table.getByText("Mã đã phát hành")).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("quan-ly-ban.png"), animations: "disabled", style: screenshotStyle });

  const guest = await browser.newPage({ baseURL, viewport: { width: 375, height: 812 } });
  try {
    const visit = (url: URL) => guest.goto(url.pathname + url.search);
    await visit(first);
    await expect(guest).toHaveURL(/\/menu$/);
    await expect(guest.getByText("Bàn HIEN-12", { exact: true }).filter({ visible: true })).toBeVisible();
    await guest.screenshot({ path: testInfo.outputPath("thuc-don-sau-quet.png"), animations: "disabled" });
    expect((await guest.context().cookies()).find(({ name }) => name === "__Host-hien-table")).toMatchObject({
      httpOnly: true, sameSite: "Lax", secure: true, path: "/",
    });
    await guest.reload();
    await expect(guest.getByText("Bàn HIEN-12", { exact: true }).filter({ visible: true })).toBeVisible();
    await table.getByRole("button", { name: "Đổi mã QR" }).click();
    const confirmRotation = page.getByRole("alertdialog");
    await expect(confirmRotation.getByText(/mã cũ sẽ mất hiệu lực ngay/i)).toBeVisible();
    await confirmRotation.getByRole("button", { name: "Đổi mã QR" }).click();
    const rotated = new URL(await link.inputValue());
    expect(rotated.href).not.toBe(first.href);
    await page.keyboard.press("Escape");
    await guest.reload();
    await expect(guest.getByRole("status").filter({ hasText: /Phiên của bàn đã đóng/ })).toBeVisible();
    await visit(first);
    await expect(guest).toHaveURL(/session=closed$/);
    await visit(rotated);
    await expect(guest.getByText("Bàn HIEN-12", { exact: true }).filter({ visible: true })).toBeVisible();

    await auth.expireTable("HIEN-12");
    await visit(rotated);
    await expect(guest).toHaveURL(/session=expired$/);
    await expect(guest.getByRole("status").filter({ hasText: /Phiên của bàn đã hết hạn/ })).toBeVisible();
    await page.reload();
    await expect(table.getByText("Hết hạn", { exact: true })).toBeVisible();
    await table.getByRole("button", { name: "Mở phiên" }).click();
    const replacement = new URL(await link.inputValue());
    await page.keyboard.press("Escape");
    await table.getByRole("button", { name: "Đóng phiên" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Đóng phiên" }).click();
    await expect(table.getByText("Đã đóng", { exact: true })).toBeVisible();
    await visit(replacement);
    await expect(guest).toHaveURL(/session=closed$/);
    await guest.goto("/menu?table=invalid");
    await expect(guest.getByRole("status").filter({ hasText: /Mã QR của bàn không hợp lệ.*liên hệ nhân viên/ })).toBeVisible();
    await expect(guest.getByRole("heading", { name: "Cà phê sữa", exact: true })).toBeVisible();
  } finally {
    await guest.close();
  }
});

const managementRoutes = [
  { label: "Danh mục", path: "/admin/categories", action: "Thêm danh mục" },
  { label: "Đồ uống", path: "/admin/products", action: "Thêm đồ uống" },
  { label: "Topping", path: "/admin/toppings", action: "Thêm topping" },
  { label: "Quản lý bàn", path: "/admin/tables", action: "Thêm bàn" },
  { label: "Mã QR", path: "/admin/qr", action: "Mở phiên" },
];

test("ADMIN opens all Phase 5 modules from the sidebar and can save menu and table changes", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, "admin");
  const nav = page.getByRole("navigation", { name: "Điều hướng quản trị" });
  await expect(nav.getByRole("link", { name: "Danh sách nhân viên" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Bán tại quầy" })).toHaveCount(0);
  for (const { label, path, action } of managementRoutes) {
    await nav.getByRole("link", { name: label, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.getByRole("heading", { name: label, exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: action, exact: true }).first()).toBeVisible();
  }

  await nav.getByRole("link", { name: "Danh mục", exact: true }).click();
  await page.getByRole("button", { name: "Thêm danh mục" }).click();
  const categoryEditor = page.getByRole("dialog", { name: "Thêm danh mục" });
  await categoryEditor.getByLabel("Tên", { exact: true }).fill("Danh mục quản trị");
  await categoryEditor.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(page.getByRole("cell", { name: "Danh mục quản trị", exact: true })).toBeVisible();

  await nav.getByRole("link", { name: "Quản lý bàn", exact: true }).click();
  await page.getByRole("button", { name: "Thêm bàn" }).click();
  const tableEditor = page.getByRole("dialog", { name: "Thêm bàn" });
  await tableEditor.getByLabel("Mã bàn").fill("ADMIN-01");
  await tableEditor.getByRole("button", { name: "Lưu thay đổi" }).click();
  const table = page.getByRole("row").filter({ has: page.getByRole("cell", { name: "ADMIN-01", exact: true }) });
  await table.getByRole("button", { name: "Mở phiên" }).click();
  await expect(page.getByRole("dialog", { name: "Mã QR bàn ADMIN-01" })).toBeVisible();
});

test("Phase 5 management remains unavailable without a session or to STAFF", async ({ page }) => {
  await page.goto("/admin/qr");
  await expect(page).toHaveURL(/\/login/);
  await signIn(page, "staff");
  const nav = page.getByRole("navigation", { name: "Điều hướng quản trị" });
  for (const { label, path } of managementRoutes) {
    await expect(nav.getByRole("link", { name: label, exact: true })).toHaveCount(0);
    await page.goto(path);
    await expect(page.getByRole("heading", { name: /Không có quyền/ })).toBeVisible();
  }
});
