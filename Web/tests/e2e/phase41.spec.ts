import { expect, test, type Page } from "@playwright/test";
import { createAuthFixture } from "./auth-fixture";

const auth = createAuthFixture({ catalog: true });
test.beforeAll(() => auth.start());
test.afterAll(() => auth.stop());

const desktop = { width: 1440, height: 900 };
const tablet = { width: 768, height: 1024 };
const mobile = { width: 375, height: 812 };
const heroSelector = "[data-cinematic-mode]";
const stageSelector = "[data-cinematic-stage]";

async function scrollThroughHero(page: Page, progress: number) {
  await page.locator(heroSelector).evaluate((hero, fraction) => {
    const stage = hero.querySelector<HTMLElement>("[data-cinematic-stage]")!;
    const start = hero.getBoundingClientRect().top + window.scrollY;
    const runway = hero.clientHeight - stage.clientHeight;
    window.scrollTo(0, start + runway * fraction);
  }, progress);
}

async function expectScene(page: Page, index: number, file: string) {
  const hero = page.locator(heroSelector);
  await expect(hero).toHaveAttribute("data-cinematic-scene", String(index));
  const frame = hero.locator("[data-cinematic-frame]").nth(index - 1);
  const caption = hero.locator("[data-cinematic-caption]").nth(index - 1);
  await expect(frame).toHaveCSS("visibility", "visible");
  await expect(frame).toHaveCSS("opacity", "1");
  await expect(caption).toHaveCSS("opacity", "1");
  if (index === 1) {
    expect(await frame.locator("img").evaluate((img: HTMLImageElement) => img.currentSrc)).toContain(file);
  } else {
    await expect(frame).toHaveCSS("background-image", new RegExp(file));
  }
}

async function expectViewportFit(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const stage = await page.locator(stageSelector).boundingBox();
  expect(stage?.height).toBeCloseTo(page.viewportSize()!.height, 0);
  await expect(page.getByRole("link", { name: "Khám phá thực đơn" })).toBeInViewport();
}

test("produced desktop frames follow all five scroll scenes and reverse", async ({ page }, testInfo) => {
  await page.setViewportSize(desktop);
  const images = new Set<string>();
  const errors: string[] = [];
  page.on("response", (response) => {
    const { pathname } = new URL(response.url());
    if (response.ok() && pathname.startsWith("/media/cinematic/")) images.add(pathname);
  });
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(page.locator(heroSelector)).toHaveAttribute("data-cinematic-mode", "sequence");
  await expectViewportFit(page);
  await expectScene(page, 1, "01-roasted-beans.webp");
  await page.screenshot({ path: testInfo.outputPath("cinematic-desktop.jpg"), quality: 92 });

  for (const { progress, scene, file } of [
    { progress: 0.30, scene: 2, file: "02-ground-coffee.webp" },
    { progress: 0.50, scene: 3, file: "03-first-drip.webp" },
    { progress: 0.70, scene: 4, file: "04-milk-and-ice.webp" },
    { progress: 0.94, scene: 5, file: "05-iced-coffee.webp" },
  ]) {
    await scrollThroughHero(page, progress);
    await expectScene(page, scene, file);
  }
  await page.screenshot({ path: testInfo.outputPath("cinematic-desktop-finished.jpg"), quality: 92 });
  expect(images.size).toBe(5);
  await scrollThroughHero(page, 0.5);
  await expectScene(page, 3, "03-first-drip.webp");
  await scrollThroughHero(page, 0);
  await expectScene(page, 1, "01-roasted-beans.webp");

  await page.getByRole("link", { name: "Bỏ qua giới thiệu" }).click();
  await expect(page).toHaveURL(/#gioi-thieu$/);
  await expect(page.getByRole("heading", { name: "Một khoảng nghỉ ở Biển." })).toBeInViewport();
  const introOffset = await page.evaluate(() => window.scrollY);
  await page.mouse.wheel(0, 260);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(introOffset + 200);
  await expect(page.getByRole("heading", { name: "Món tại Biển" })).toBeInViewport();
  expect(errors).toEqual([]);
});

test("mobile uses the portrait frames and the menu is one click away", async ({ page }, testInfo) => {
  await page.setViewportSize(mobile);
  await page.goto("/");
  await expect(page.locator(heroSelector)).toHaveAttribute("data-cinematic-mode", "sequence");
  await expectViewportFit(page);
  await expectScene(page, 1, "01-roasted-beans-mobile.webp");
  await page.screenshot({ path: testInfo.outputPath("cinematic-mobile.jpg"), quality: 92 });
  await scrollThroughHero(page, 0.5);
  await expectScene(page, 3, "03-first-drip-mobile.webp");
  await page.screenshot({ path: testInfo.outputPath("cinematic-mobile-phin.jpg"), quality: 92 });
  await page.getByRole("link", { name: "Khám phá thực đơn" }).click();
  await expect(page).toHaveURL(/\/menu$/);
  await expect(page.locator(heroSelector)).toBeHidden();
  await expect(page.getByRole("searchbox", { name: "Tìm món" })).toBeVisible();
});

test("reduced motion serves a static single-viewport poster at tablet width", async ({ page }, testInfo) => {
  await page.setViewportSize(tablet);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const images: string[] = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith("/media/cinematic/")) images.push(pathname);
  });
  await page.goto("/");
  const hero = page.locator(heroSelector);
  await expect(hero).toHaveAttribute("data-cinematic-mode", "poster");
  await expectViewportFit(page);
  await page.locator("[data-cinematic-poster]").evaluate((img: HTMLImageElement) => img.decode());
  expect(images).toEqual(["/media/cinematic/01-roasted-beans.webp"]);
  expect(await hero.evaluate((section) => section.clientHeight)).toBe(tablet.height);
  await page.screenshot({ path: testInfo.outputPath("cinematic-tablet-reduced-motion.jpg"), quality: 92 });
});

test("a low-memory device stays on the poster and avoids sequence downloads", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "deviceMemory", { value: 2 }));
  await page.setViewportSize(mobile);
  const additionalFrames: string[] = [];
  page.on("request", (request) => {
    if (/\/media\/cinematic\/0[2-5]-/.test(request.url())) additionalFrames.push(request.url());
  });
  await page.goto("/");
  await expect(page.locator(heroSelector)).toHaveAttribute("data-cinematic-mode", "poster");
  await page.locator("[data-cinematic-poster]").evaluate((img: HTMLImageElement) => img.decode());
  expect(additionalFrames).toEqual([]);
});

test("missing sequence media falls back to the loaded first frame and ordinary scrolling", async ({ page }) => {
  await page.setViewportSize(desktop);
  let missing = false;
  await page.route("**/media/cinematic/03-first-drip.webp", (route) => {
    missing = true;
    return route.fulfill({ status: 404 });
  });
  await page.goto("/");
  await expect.poll(() => missing).toBe(true);
  const hero = page.locator(heroSelector);
  await expect(hero).toHaveAttribute("data-cinematic-mode", "poster");
  await expectScene(page, 1, "01-roasted-beans.webp");
  expect(await hero.evaluate((section) => section.clientHeight)).toBe(desktop.height);
  await page.getByRole("link", { name: "Bỏ qua giới thiệu" }).click();
  await expect(page.getByRole("heading", { name: "Một khoảng nghỉ ở Biển." })).toBeInViewport();
});

test("missing first frame loads the existing coffee poster", async ({ page }) => {
  await page.setViewportSize(mobile);
  await page.route("**/media/cinematic/01-roasted-beans-mobile.webp", (route) => route.fulfill({ status: 404 }));
  await page.goto("/");
  await expect(page.locator(heroSelector)).toHaveAttribute("data-cinematic-mode", "poster");
  const poster = page.locator("[data-cinematic-poster]");
  await expect(poster).toHaveAttribute("src", "/images/hien/coffee-hero.webp");
  await poster.evaluate((img: HTMLImageElement) => img.decode());
  await expectViewportFit(page);
});

test("a QR-style URL goes directly to the existing menu without cinematic media", async ({ page }) => {
  await page.setViewportSize(mobile);
  const requested: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/media/cinematic/")) requested.push(request.url());
  });
  const response = await page.goto("/menu?table=phase41-opaque-preview");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveURL(/\/menu\?session=invalid$/);
  await expect(page.getByRole("heading", { name: "Thực đơn", exact: true })).toBeVisible();
  await expect(page.locator(heroSelector)).toHaveCount(0);
  await expect(page.getByText("Chưa xác định bàn").filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: /Mã QR của bàn không hợp lệ/ })).toBeVisible();
  await page.getByRole("searchbox", { name: "Tìm món" }).fill("ca phe sua");
  await expect(page.getByRole("heading", { name: "Cà phê sữa" })).toBeVisible();
  expect(requested).toEqual([]);
});
