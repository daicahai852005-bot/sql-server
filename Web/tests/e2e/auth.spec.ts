import { expect, test, type Page } from "@playwright/test";
import { createAuthFixture, fixturePassword } from "./auth-fixture";

const auth = createAuthFixture();

test.beforeAll(async () => auth.start());
test.afterAll(async () => auth.stop());

async function fillLogin(page: Page, email: string, password = fixturePassword) {
  await page.goto("/login");
  await page.getByLabel("Email công việc").fill(email);
  await page.getByLabel("Mật khẩu").fill(password);
}

async function login(page: Page, email: string) {
  await fillLogin(page, email);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

test("public home stays accessible and protected entries reject a missing session", async ({ page }) => {
  const customerHome = await page.goto("/");
  expect(customerHome?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Một ly cà phê/);
  await page.goto("/admin/employees");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Đăng nhập nhân viên" })).toBeVisible();
  for (const path of ["/api/auth/session", "/api/admin/employees"]) {
    expect((await page.request.get(path)).status()).toBe(401);
  }
});

test("ADMIN session uses a secure cookie, survives reload and ends on logout", async ({ page, context }) => {
  const submitted = page.waitForResponse((response) => response.request().method() === "POST"
    && new URL(response.url()).pathname === "/login");
  await login(page, "admin@example.test");
  const headers = await (await submitted).headerValues("set-cookie");
  const issuedCookie = headers.find((value) => value.startsWith("__Host-coffee-employee="));
  expect(issuedCookie).toMatch(/;\s*SameSite=Lax(?:;|$)/i);
  const cookie = (await context.cookies()).find(({ name }) => name === "__Host-coffee-employee");
  expect(cookie).toMatchObject({ httpOnly: true, secure: true, path: "/" });
  expect(await page.evaluate(() => document.cookie)).not.toContain("coffee-employee");
  const employeeHome = await page.reload();
  expect(employeeHome?.headers()["cache-control"]).toContain("no-store");
  await expect(page.getByText("Admin Fixture")).toBeVisible();

  const session = await page.request.get("/api/auth/session");
  expect(session.status()).toBe(200);
  expect(session.headers()["cache-control"]).toContain("no-store");
  expect(await session.json()).toEqual({
    data: { id: expect.any(String), fullName: "Admin Fixture", role: "ADMIN" },
  });
  await page.getByRole("link", { name: "Danh sách nhân viên" }).click();
  await expect(page.getByRole("rowheader", { name: "Staff Fixture" })).toBeVisible();
  expect((await page.request.get("/api/admin/employees")).status()).toBe(200);

  const previousLogouts = auth.stats.logouts;
  await page.getByRole("button", { name: "Menu tài khoản" }).click();
  await page.getByRole("menuitem", { name: "Đăng xuất" }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect(auth.stats.logouts).toBe(previousLogouts + 1);
  expect((await context.cookies()).some(({ name }) => name.includes("coffee-employee"))).toBe(false);
  expect((await page.request.get("/api/auth/session")).status()).toBe(401);
});

test("STAFF cannot open an ADMIN page or read its API despite ADMIN user metadata", async ({ page }) => {
  await login(page, "staff@example.test");
  await expect(page.getByText("Staff Fixture")).toBeVisible();
  await expect(page.getByRole("link", { name: "Danh sách nhân viên" })).toHaveCount(0);
  await page.goto("/admin/employees");
  await expect(page.getByRole("heading", { name: "Không có quyền truy cập" })).toBeVisible();
  await expect(page.getByText("Admin Fixture")).toHaveCount(0);
  expect((await page.request.get("/api/admin/employees")).status()).toBe(403);
});

for (const { email, password } of [
  { email: "admin@example.test", password: "wrong-password" },
  { email: "inactive@example.test", password: fixturePassword },
  { email: "unprovisioned@example.test", password: fixturePassword },
]) {
  test(`denies ${email} with ${password === fixturePassword ? "an ineligible profile" : "a bad password"}`, async ({ page, context }) => {
    await fillLogin(page, email, password);
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await expect(page.locator("form").getByRole("alert")).toHaveText("Không thể đăng nhập bằng thông tin đã nhập.");
    expect((await context.cookies()).some(({ name }) => name.includes("coffee-employee"))).toBe(false);
    expect((await page.request.get("/api/auth/session")).status()).toBe(401);
  });
}

test("deactivation blocks a previously authenticated session on the next request", async ({ page }) => {
  const email = "staff@example.test";
  await login(page, email);
  auth.setActive(email, false);
  try {
    expect((await page.request.get("/api/auth/session")).status()).toBe(403);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Không có quyền truy cập" })).toBeVisible();
  } finally {
    auth.setActive(email, true);
  }
});

test("proxy rotates an expired session and sends the replacement as a private cookie", async ({ page, context }) => {
  await login(page, "staff@example.test");
  const cookie = (await context.cookies()).find(({ name }) => name === "__Host-coffee-employee");
  expect(cookie).toBeDefined();
  if (!cookie) throw new Error("Missing employee cookie");
  const stored = JSON.parse(Buffer.from(cookie.value.replace(/^base64-/, ""), "base64url").toString("utf8"));
  const oldRefreshToken = stored.refresh_token;
  const expired = Buffer.from(JSON.stringify({ ...stored, expires_at: 1 })).toString("base64url");
  await context.addCookies([{ ...cookie, value: `base64-${expired}` }]);

  const previousRefreshes = auth.stats.refreshes;
  const response = await page.request.get("/api/auth/session");
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(auth.stats.refreshes).toBe(previousRefreshes + 1);
  const newCookie = (await context.cookies()).find(({ name }) => name === cookie.name);
  expect(newCookie?.value).not.toBe(cookie.value);
  const renewed = JSON.parse(Buffer.from(newCookie?.value.replace(/^base64-/, "") ?? "", "base64url").toString("utf8"));
  expect(renewed.refresh_token).not.toBe(oldRefreshToken);
});

test("login actions with a different or missing Origin never reach Supabase", async ({ page }) => {
  await fillLogin(page, "admin@example.test");
  const previousAttempts = auth.stats.passwordAttempts;
  await page.route("**/login", (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );
  const submission = page.waitForRequest((request) => request.method() === "POST" && request.url().endsWith("/login"));
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  const original = await submission;
  const headers = await original.allHeaders();
  delete headers.origin;
  delete headers["content-length"];
  const data = original.postDataBuffer() ?? undefined;
  expect(data?.length).toBeGreaterThan(0);

  const crossOrigin = await page.request.post("/login", {
    headers: { ...headers, origin: "https://other.example.test" },
    data,
    maxRedirects: 0,
  });
  expect(crossOrigin.status()).toBeGreaterThanOrEqual(400);
  await page.request.post("/login", { headers, data, maxRedirects: 0 });
  expect(auth.stats.passwordAttempts).toBe(previousAttempts);
  expect((await page.request.get("/api/auth/session")).status()).toBe(401);
});

test("login remains usable at mobile width", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Đăng nhập nhân viên" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Đăng nhập", exact: true })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});
