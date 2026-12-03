import { expect, test, type Page } from "@playwright/test";
import { createAuthFixture, fixturePassword } from "./auth-fixture";

const auth = createAuthFixture({ catalog: true });
const desktop = { width: 1440, height: 1000 };
const tablet = { width: 768, height: 1024 };
const mobile = { width: 375, height: 812 };

test.beforeAll(async () => auth.start());
test.afterAll(async () => auth.stop());

async function signIn(page: Page, user: string) {
  await page.goto("/login");
  await page.getByLabel("Email công việc").fill(`${user}@example.test`);
  await page.getByLabel("Mật khẩu").fill(fixturePassword);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();
}

async function expectNoPageOverflow(page: Page) {
  const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(hasOverflow).toBe(false);
}

test("desktop sidebar collapses, navigates and highlights the active page", async ({ page }) => {
  await page.setViewportSize(desktop);
  await signIn(page, "manager");
  const navigation = page.getByRole("navigation", { name: "Điều hướng quản trị" });
  const collapse = page.getByRole("button", { name: "Thu gọn thanh điều hướng" });
  await expect(collapse).toHaveAttribute("aria-expanded", "true");
  await collapse.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Mở rộng thanh điều hướng" })).toHaveAttribute("aria-expanded", "false");
  await navigation.getByRole("link", { name: "Đơn hàng" }).click();
  await expect(page.getByRole("heading", { name: "Đơn hàng" })).toBeVisible();
  await expect(navigation.getByRole("link", { name: "Đơn hàng" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("region", { name: "Chờ tiếp nhận" })).toBeVisible();
  await navigation.getByRole("link", { name: "Bảng điều khiển" }).click();
  await expect(page.getByRole("heading", { name: "Tổng quan" })).toBeVisible();
  await expectNoPageOverflow(page);
});

test("mobile drawer closes on Escape and after navigation, with focus returned to its trigger", async ({ page }, testInfo) => {
  await page.setViewportSize(mobile);
  await signIn(page, "staff");
  const trigger = page.getByRole("button", { name: "Mở điều hướng" });
  await trigger.click();
  const drawer = page.getByRole("dialog", { name: "Điều hướng quản trị" });
  await expect(drawer).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("drawer-mobile.jpg"), quality: 90, animations: "disabled" });
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await drawer.getByRole("link", { name: "Đơn hàng" }).click();
  await expect(page.getByRole("heading", { name: "Đơn hàng" })).toBeVisible();
  await expect(drawer).toHaveCount(0);
  await expectNoPageOverflow(page);
});

for (const role of [
  { user: "manager", allowed: "Doanh thu", hidden: "Phiếu chi" },
  { user: "staff", allowed: "Bán tại quầy", hidden: "Hóa đơn" },
  { user: "cashier", allowed: "Hóa đơn", hidden: "Nguyên liệu" },
  { user: "warehouse", allowed: "Nguyên liệu", hidden: "Doanh thu" },
  { user: "accountant", allowed: "Phiếu chi", hidden: "Bán tại quầy" },
]) {
  test(`${role.user} sees only navigation for the role`, async ({ page }) => {
    await page.setViewportSize(desktop);
    await signIn(page, role.user);
    const navigation = page.getByRole("navigation", { name: "Điều hướng quản trị" });
    await expect(navigation.getByRole("link", { name: role.allowed, exact: true })).toBeVisible();
    await expect(navigation.getByRole("link", { name: role.hidden, exact: true })).toHaveCount(0);
    await expect(navigation.getByRole("link", { name: "Danh sách nhân viên" })).toHaveCount(0);
    if (role.user === "staff") {
      await page.goto("/admin/revenue");
      await expect(page.getByRole("heading", { name: "Không có quyền truy cập" })).toBeVisible();
    }
  });
}

test("ADMIN directory remains protected and readable at desktop and mobile widths", async ({ page }, testInfo) => {
  await page.setViewportSize(desktop);
  await signIn(page, "admin");
  await page.getByRole("link", { name: "Danh sách nhân viên" }).click();
  const directory = page.getByRole("table", { name: "Hồ sơ nhân viên" });
  await expect(directory.getByRole("rowheader", { name: "Admin Fixture" })).toBeVisible();
  await expect(directory.getByRole("row", { name: /Inactive Fixture/ })).toContainText("Đã khóa");
  await expect(directory.getByRole("row", { name: /Staff Fixture/ })).toContainText("Nhân viên bán hàng / pha chế");
  await expect(page.getByRole("navigation", { name: "Đường dẫn" })).toContainText("Danh sách nhân viên");
  await page.screenshot({ path: testInfo.outputPath("employees-desktop.jpg"), fullPage: true, quality: 90 });
  await page.setViewportSize(mobile);
  await expect(directory.getByRole("columnheader", { name: "Trạng thái" })).toBeInViewport();
  await expectNoPageOverflow(page);
  await page.screenshot({ path: testInfo.outputPath("employees-mobile.jpg"), fullPage: true, quality: 90 });
  await page.getByRole("button", { name: "Menu tài khoản" }).click();
  await expect(page.getByRole("menu")).toContainText("Quản trị viên");
  await page.getByRole("menuitem", { name: "Đăng xuất" }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect((await page.request.get("/api/admin/employees")).status()).toBe(401);
});

test("dashboard streams its loading state and keeps unavailable metrics empty", async ({ page }, testInfo) => {
  await page.setViewportSize(desktop);
  await signIn(page, "manager");
  const release = auth.pauseProfileReads();
  try {
    await page.goto("/admin", { waitUntil: "commit" });
    await expect(page.getByRole("status", { name: "Đang tải cổng nhân viên" })).toBeVisible();
  } finally {
    release();
  }
  const metrics = page.getByRole("region", { name: "Chỉ số hoạt động" });
  await expect(metrics.getByRole("heading", { name: "Doanh thu ghi nhận" })).toBeVisible();
  await expect(metrics.getByRole("heading", { name: "Tiền thực thu" })).toBeVisible();
  await expect(metrics.getByText("Chưa có dữ liệu", { exact: true })).toHaveCount(4);
  await expect(metrics.getByText("0", { exact: true })).toBeVisible();
  await expect(page.getByText("Chưa có dữ liệu doanh thu")).toBeVisible();
  await expect(page.getByText("Chưa có đơn để hiển thị")).toBeVisible();
  await expect(page.getByText("Chưa có dữ liệu tồn kho")).toBeVisible();
  await expect(page.getByText("Bàn hoạt động", { exact: true })).toBeVisible();
  await expectNoPageOverflow(page);
  await page.screenshot({ path: testInfo.outputPath("dashboard-desktop.jpg"), fullPage: true, quality: 90 });
  await page.setViewportSize({ width: 1280, height: 900 });
  await expectNoPageOverflow(page);
  await page.setViewportSize(tablet);
  await expectNoPageOverflow(page);
  await page.setViewportSize(mobile);
  await expectNoPageOverflow(page);
  await page.screenshot({ path: testInfo.outputPath("dashboard-mobile.jpg"), fullPage: true, quality: 90 });
});

test("customer menu and preview routes retain their Phase 4 presentation", async ({ page }, testInfo) => {
  await page.setViewportSize(desktop);
  expect((await page.goto("/"))?.status()).toBe(200);
  await expect(page.getByRole("img", { name: /cà phê sữa đá/ })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("customer-desktop.jpg"), fullPage: true, quality: 90 });
  await page.setViewportSize(mobile);
  await expectNoPageOverflow(page);
  await page.screenshot({ path: testInfo.outputPath("customer-mobile.jpg"), fullPage: true, quality: 90 });
  await page.getByRole("link", { name: "Xem thực đơn", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Thực đơn" })).toBeVisible();
  await expect(page.getByText("Chưa xác định bàn").filter({ visible: true })).toBeVisible();
  await expectNoPageOverflow(page);
  const categories = page.getByRole("tablist", { name: "Danh mục món" });
  expect(await categories.evaluate((list) => {
    const bounds = list.getBoundingClientRect();
    return [...list.querySelectorAll('[role="tab"]')].every((tab) => tab.getBoundingClientRect().bottom <= bounds.bottom);
  })).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("menu-mobile.jpg"), fullPage: true, quality: 90 });
  await page.getByRole("tab", { name: "Trà" }).click();
  await expect(page.getByRole("heading", { name: "Trà đào cam sả" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Cà phê sữa" })).toHaveCount(0);
  await page.getByRole("searchbox", { name: "Tìm món" }).fill("khong co");
  await expect(page.getByText("Không tìm thấy món")).toBeVisible();
  await page.getByRole("button", { name: "Xóa bộ lọc" }).click();
  await page.getByRole("searchbox", { name: "Tìm món" }).fill("ca phe sua");
  const customize = page.getByRole("button", { name: "Tùy chỉnh Cà phê sữa" });
  await customize.click();
  const dialog = page.getByRole("dialog", { name: "Cà phê sữa" });
  const large = dialog.getByRole("radio", { name: /Lớn/ });
  await large.check();
  await expect(large).toBeChecked();
  await page.screenshot({ path: testInfo.outputPath("customization-mobile.jpg"), quality: 90, animations: "disabled" });
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(customize).toBeFocused();
  await customize.click();
  await dialog.getByRole("button", { name: "Xong" }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole("link", { name: "Xem giỏ hàng" }).click();
  await expect(page.getByText("Giỏ hàng đang trống")).toBeVisible();
  await page.goto("/checkout");
  await expect(page.getByRole("heading", { name: "Xác nhận đặt món", exact: true })).toBeVisible();
  await expect(page.getByText("Cần phiên bàn hợp lệ")).toBeVisible();
  await page.getByRole("link", { name: "Theo dõi đơn" }).click();
  await expect(page.getByText("Chưa có giao dịch")).toBeVisible();
  await expectNoPageOverflow(page);
});

test("login remains readable from mobile through desktop", async ({ page }, testInfo) => {
  await page.setViewportSize(mobile);
  await page.goto("/login");
  for (const viewport of [mobile, tablet, desktop]) {
    await page.setViewportSize(viewport);
    await expect(page.getByRole("heading", { name: "Đăng nhập nhân viên" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Đăng nhập", exact: true })).toBeInViewport();
    await expectNoPageOverflow(page);
    if (viewport !== tablet) {
      if (viewport === desktop) {
        await page.locator('img[src*="coffee-hero"]').evaluate((image: HTMLImageElement) => image.decode());
      }
      await page.screenshot({
        path: testInfo.outputPath(viewport === mobile ? "login-mobile.jpg" : "login-desktop.jpg"),
        fullPage: true,
        quality: 90,
      });
    }
  }
});
