import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { createAuthFixture, fixturePassword } from "./auth-fixture";
import { mockFeed } from "./order-feed-fixture";

const fixture = createAuthFixture({ catalog: true, ordering: true });
test.beforeAll(() => fixture.start());
test.afterAll(() => fixture.stop());
test.setTimeout(60_000);

async function openBoard(page: Page, role: string) {
  await page.goto("/login");
  await page.getByLabel("Email công việc").fill(role + "@example.test");
  await page.getByLabel("Mật khẩu").fill(fixturePassword);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto("/admin/orders");
  await expect(page.getByRole("heading", { name: "Đơn hàng", exact: true })).toBeVisible();
}

async function place(page: Page, table: string) {
  await page.goto(await fixture.qrFor(table));
  await page.getByRole("button", { name: "Tùy chỉnh Cà phê sữa" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /Thêm vào giỏ/ }).click();
  await page.getByRole("link", { name: "Xem giỏ hàng" }).click();
  await page.getByRole("link", { name: "Kiểm tra đơn" }).click();
  await page.getByRole("button", { name: "Kiểm tra giá và tồn kho" }).click();
  await page.getByRole("button", { name: "Xác nhận đặt món" }).click();
  const heading = page.getByRole("heading", { name: /^Đơn H-/ });
  await expect(heading).toBeVisible();
  return { id: new URL(page.url()).searchParams.get("id")!, name: await heading.innerText() };
}

test("an accepted unpaid order explains missing payment data and restores both actions when available", async ({ page, browser, baseURL }) => {
  await openBoard(page, "admin");
  const customer = await browser.newPage({ baseURL, viewport: { width: 375, height: 812 }, hasTouch: true });
  try {
    const { id } = await place(customer, "B10");
    const path = "/api/orders/" + id;
    const accepted = await page.request.post("/api/admin/orders/" + id, {
      headers: { Origin: baseURL! }, data: { expected: "PENDING", target: "ACCEPTED" },
    });
    expect(accepted.status()).toBe(200);
    let legacy = true;
    await customer.route((url) => url.pathname === path, async (route) => {
      if (!legacy) return route.continue();
      const response = await route.fetch();
      const body = await response.json();
      delete body.data.payment;
      delete body.data.invoice;
      await route.fulfill({ response, json: body });
    });
    const reload = customer.getByRole("button", { name: "Làm mới trạng thái" });
    await reload.click();
    await expect(customer.getByText("Đã tiếp nhận", { exact: true }).first()).toBeVisible();
    await expect(customer.getByText("Chưa thanh toán", { exact: true })).toBeVisible();
    await expect(customer.getByText(/Thanh toán hiện chưa sẵn sàng/)).toBeVisible();
    await expect(customer.getByRole("button", { name: "QR mô phỏng", exact: true })).toHaveCount(0);
    await expect(customer.getByRole("button", { name: "Chọn trả tiền mặt" })).toHaveCount(0);

    legacy = false;
    await reload.click();
    await expect(customer.getByText(/Thanh toán hiện chưa sẵn sàng/)).toHaveCount(0);
    await expect(customer.getByRole("button", { name: "QR mô phỏng", exact: true })).toBeVisible();
    await expect(customer.getByRole("button", { name: "Chọn trả tiền mặt" })).toBeVisible();
  } finally {
    await customer.close();
  }
});

test("demo QR fails, retries, survives a lost response, and refreshes the employee card via Realtime", async ({ page, browser, baseURL }, info) => {
  const realtime = await mockFeed(page);
  await openBoard(page, "admin");
  await expect(page.getByText("Đã kết nối", { exact: true })).toBeVisible();
  const customer = await browser.newPage({ baseURL, viewport: { width: 375, height: 812 }, hasTouch: true });
  const stranger = await browser.newPage({ baseURL });
  try {
    const order = await place(customer, "B07");
    const endpoint = `/api/orders/${order.id}/payment`;
    const payload = { method: "DEMO_QR", outcome: "success", key: randomUUID() };
    expect((await customer.request.post(endpoint, { headers: { Origin: "https://other.invalid" }, data: payload })).status()).toBe(403);
    await stranger.goto(await fixture.qrFor("B08"));
    expect((await stranger.request.post(endpoint, { headers: { Origin: baseURL! }, data: payload })).status()).toBe(404);
    realtime.emit(1);
    const card = page.getByRole("article", { name: order.name });
    await expect(card.getByText("Chưa thanh toán", { exact: true })).toBeVisible();
    await customer.getByRole("button", { name: "QR mô phỏng", exact: true }).click();
    await expect(customer.getByText("QR mô phỏng · Không thanh toán được")).toBeVisible();
    await expect(customer.getByRole("img", { name: "QR chứa thông báo mô phỏng" })).toBeVisible();
    await customer.screenshot({ path: info.outputPath("demo-qr-mobile.png"), fullPage: true, animations: "disabled" });

    const attempts: { outcome: string; key: string }[] = [];
    let lostSuccess = false;
    await customer.route("**" + endpoint, async (route) => {
      const attempt = route.request().postDataJSON();
      attempts.push(attempt);
      if (attempt.outcome === "success" && !lostSuccess) {
        lostSuccess = true;
        expect((await route.fetch()).status()).toBe(200);
        await route.abort("connectionreset");
      } else await route.continue();
    });
    await customer.getByRole("button", { name: "Mô phỏng thất bại" }).click();
    await expect(customer.getByText("Thất bại", { exact: true })).toBeVisible();
    await expect(customer.getByRole("heading", { name: "Xác nhận thanh toán" })).toHaveCount(0);
    realtime.emit(2);
    await expect(card.getByText("Thất bại", { exact: true })).toBeVisible();
    await customer.getByRole("button", { name: "Mô phỏng thành công" }).click();
    await customer.getByRole("button", { name: "Thử lại yêu cầu này" }).click();
    await expect(customer.getByText("Đã thanh toán", { exact: true })).toBeVisible();
    await expect(customer.getByRole("heading", { name: "Xác nhận thanh toán" })).toHaveCount(1);
    await expect(customer.getByText(/Không phát sinh tiền thật/)).toBeVisible();
    await expect(customer.getByRole("heading", { name: "Hóa đơn nội bộ" })).toHaveCount(0);
    expect(attempts.map(({ outcome }) => outcome)).toEqual(["failure", "success", "success"]);
    expect(attempts[0].key).not.toBe(attempts[1].key);
    expect(attempts[1].key).toBe(attempts[2].key);

    realtime.emit(3);
    await expect(card.getByText("Tiền mô phỏng", { exact: true })).toBeVisible();
    await expect(card.getByText("Đã thanh toán", { exact: true })).toBeVisible();
    await expect(card.getByText("Chờ tiếp nhận", { exact: true })).toBeVisible();
    await expect(card).toHaveCount(1);
    await expect.poll(() => customer.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  } finally {
    await Promise.all([customer.close(), stranger.close()]);
  }
});

test("cashier confirms cash and an authorized manager refunds before preparation", async ({ page, browser, baseURL }, info) => {
  const customer = await browser.newPage({ baseURL, viewport: { width: 390, height: 844 } });
  const staff = await browser.newPage({ baseURL });
  const manager = await browser.newPage({ baseURL, viewport: { width: 1180, height: 900 } });
  try {
    const order = await place(customer, "B09");
    await customer.getByRole("button", { name: "Chọn trả tiền mặt" }).click();
    await expect(customer.getByText(/Bạn đã chọn tiền mặt/)).toBeVisible();
    await expect(customer.getByText("Chưa thanh toán", { exact: true })).toBeVisible();

    await openBoard(staff, "staff");
    const endpoint = `/api/admin/orders/${order.id}/payment`;
    const payment = { action: "cash", confirmed: true, key: randomUUID() };
    expect((await staff.request.post(endpoint, { headers: { Origin: baseURL! }, data: payment })).status()).toBe(403);
    await openBoard(page, "cashier");
    await page.getByRole("article", { name: order.name }).getByRole("button", { name: "Chi tiết đơn" }).click();
    const cashierDetails = page.getByRole("dialog", { name: order.name });
    await expect(cashierDetails.getByText(/Khách chọn trả tiền mặt/)).toBeVisible();
    await cashierDetails.getByRole("button", { name: "Ghi nhận thu tiền mặt" }).click();
    await expect(cashierDetails.getByRole("button", { name: "Xác nhận đã thu" })).toBeDisabled();
    await cashierDetails.getByRole("checkbox", { name: "Tôi đã nhận đủ tiền mặt." }).check();
    await cashierDetails.getByRole("button", { name: "Xác nhận đã thu" }).click();
    await expect(cashierDetails.getByRole("heading", { name: "Xác nhận thanh toán" })).toBeVisible();
    await expect(cashierDetails.getByRole("button", { name: "Hoàn tiền và hủy đơn" })).toHaveCount(0);
    await expect(customer.getByRole("heading", { name: "Xác nhận thanh toán" })).toBeVisible({ timeout: 15_000 });
    await expect(customer.getByText("Đã thanh toán", { exact: true })).toBeVisible();
    await expect(customer.getByRole("heading", { name: "Hóa đơn nội bộ" })).toHaveCount(0);

    await openBoard(manager, "manager");
    await manager.getByRole("article", { name: order.name }).getByRole("button", { name: "Xem để tiếp nhận" }).click();
    const details = manager.getByRole("dialog", { name: order.name });
    await details.getByRole("button", { name: "Hoàn tiền và hủy đơn" }).click();
    await details.getByLabel("Lý do hoàn tiền").fill("Khách đổi ý");
    await details.getByRole("checkbox", { name: "Tôi đã trả lại tiền mặt cho khách." }).check();
    await manager.screenshot({ path: info.outputPath("cash-refund-operator.png"), animations: "disabled" });
    await details.getByRole("button", { name: "Xác nhận hoàn và hủy" }).click();
    await expect(details.getByRole("heading", { name: "Xác nhận hoàn tiền" })).toBeVisible();
    await expect(customer.getByText("Đã hoàn tiền", { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(customer.getByText("Đơn đã hủy", { exact: true })).toBeVisible();
  } finally {
    await Promise.all([customer.close(), staff.close(), manager.close()]);
  }
});

test("refund success requires the persisted result, and an uncertain response retries with the same key", async ({ page, browser, baseURL }) => {
  const customer = await browser.newPage({ baseURL });
  try {
    const order = await place(customer, "B06");
    const paymentPath = `/api/admin/orders/${order.id}/payment`;
    const trackingPath = `/api/orders/${order.id}`;
    const qrPayment = await customer.request.post(trackingPath + "/payment", {
      headers: { Origin: baseURL! }, data: { key: randomUUID(), method: "DEMO_QR", outcome: "success" },
    });
    expect(qrPayment.status()).toBe(200);
    const readTracking = async () => (await (await customer.request.get(trackingPath)).json()).data;
    await openBoard(page, "admin");
    let mismatchedDetail = true;
    await page.route((url) => url.pathname === `/api/admin/orders/${order.id}`, async (route) => {
      if (!mismatchedDetail) return route.continue();
      const response = await route.fetch();
      const body = await response.json();
      await route.fulfill({ response, json: { data: { ...body.data, id: randomUUID() } } });
    });
    await page.getByRole("article", { name: order.name }).getByRole("button", { name: "Xem để tiếp nhận" }).click();
    const details = page.getByRole("dialog", { name: order.name });
    await expect(details.getByText("Chưa tải được đúng đơn.")).toBeVisible();
    await expect(details.getByRole("button", { name: "Hoàn tiền và hủy đơn" })).toHaveCount(0);
    mismatchedDetail = false;
    await details.getByRole("button", { name: "Tải lại", exact: true }).click();
    await details.getByRole("button", { name: "Hoàn tiền và hủy đơn" }).click();
    await details.getByLabel("Lý do hoàn tiền").fill("Hoàn mô phỏng kiểm thử");
    await details.getByRole("checkbox", { name: /Tôi xác nhận hoàn tiền mô phỏng/ }).check();
    const submit = details.getByRole("button", { name: "Xác nhận hoàn và hủy" });
    const attempts: { key: string }[] = [];
    let rejectFirst = true;
    await page.route((url) => url.pathname === paymentPath, async (route) => {
      const payload = route.request().postDataJSON();
      attempts.push(payload);
      if (!rejectFirst) return route.continue();
      rejectFirst = false;
      const response = await route.fetch({ postData: { ...payload, expectedRemaining: "1" } });
      expect(response.status()).toBe(409);
      const body = await response.json();
      await route.fulfill({ response, json: { ...body, data: { kind: "REFUND" } } });
    });
    await submit.click();
    await expect(details.getByRole("alert")).toContainText("Số dư hoàn đã thay đổi");
    await expect(page.getByText("Đã ghi nhận hoàn tiền", { exact: true })).toHaveCount(0);
    await expect(submit).toBeEnabled();
    expect((await readTracking()).payment.entries.map((entry: { kind: string }) => entry.kind)).toEqual(["CHARGE"]);

    fixture.acknowledgeRefundWithoutWrite(order.id);
    const [unverified] = await Promise.all([
      page.waitForResponse((response) => new URL(response.url()).pathname === paymentPath),
      submit.click(),
    ]);
    expect(unverified.status()).toBe(503);
    await expect(page.getByText("Đã ghi nhận hoàn tiền", { exact: true })).toHaveCount(0);
    await expect(details.getByRole("heading", { name: "Xác nhận hoàn tiền" })).toHaveCount(0);
    await expect(details.getByText("Chờ tiếp nhận", { exact: true }).first()).toBeVisible();
    expect((await readTracking()).status).toBe("PENDING");

    const [confirmed] = await Promise.all([
      page.waitForResponse((response) => new URL(response.url()).pathname === paymentPath),
      details.getByRole("button", { name: "Thử lại yêu cầu này" }).click(),
    ]);
    expect(confirmed.status()).toBe(200);
    const receipt = (await confirmed.json()).data;
    expect(attempts.map(({ key }) => key)).toEqual([attempts[0].key, attempts[1].key, attempts[1].key]);
    expect(attempts[0].key).not.toBe(attempts[1].key);
    await expect(details.getByRole("heading", { name: "Xác nhận hoàn tiền" })).toHaveCount(1);
    await expect(details.getByText("Đã hủy", { exact: true }).first()).toBeVisible();
    const replay = await page.request.post(paymentPath.replace(order.id, order.id.toUpperCase()), {
      headers: { Origin: baseURL! }, data: attempts[2],
    });
    expect(replay.status()).toBe(200);
    expect((await replay.json()).data).toEqual(receipt);
    const tracking = await readTracking();
    expect(tracking.status).toBe("CANCELLED");
    expect(tracking.payment.entries.filter((entry: { kind: string }) => entry.kind === "REFUND")).toHaveLength(1);
  } finally {
    await customer.close();
  }
});

test("admin QR refund dialog requires a reason and confirmation before sending one POST", async ({ page, browser, baseURL }) => {
  const customer = await browser.newPage({ baseURL });
  try {
    const order = await place(customer, "B05");
    const orderPath = `/api/admin/orders/${order.id}`;
    const paymentPath = orderPath + "/payment";
    const charge = await customer.request.post(`/api/orders/${order.id}/payment`, {
      headers: { Origin: baseURL! }, data: { key: randomUUID(), method: "DEMO_QR", outcome: "success" },
    });
    expect(charge.status()).toBe(200);
    const amount = (await charge.json()).data.amount;
    const before = await fixture.refundSnapshot(order.id);
    expect(before).toMatchObject({ status: "PENDING", refunds: 0, vouchers: 0, refundAudit: 0, cancelAudit: 0, released: 0 });
    expect(before.held).toBeGreaterThan(0);
    await openBoard(page, "admin");
    const initial = await page.request.get(orderPath);
    expect(initial.status()).toBe(200);
    const detail = (await initial.json()).data;
    expect(detail.refundableCharge).toMatchObject({ method: "DEMO_QR", remaining: amount });

    const posts: { path: string; body: unknown }[] = [];
    page.on("request", (request) => {
      const path = new URL(request.url()).pathname;
      if (request.method() === "POST" && /^\/api\/admin\/orders\/[^/]+\/payment$/.test(path)) {
        posts.push({ path, body: request.postDataJSON() });
      }
    });
    await page.getByRole("article", { name: order.name }).getByRole("button", { name: "Xem để tiếp nhận" }).click();
    const dialog = page.getByRole("dialog", { name: order.name });
    await expect(dialog.getByText("QR mô phỏng · Không phát sinh tiền thật", { exact: true })).toBeVisible();
    const openRefund = dialog.getByRole("button", { name: "Hoàn tiền và hủy đơn", exact: true });
    const submit = dialog.getByRole("button", { name: "Xác nhận hoàn và hủy", exact: true });
    const reason = dialog.getByLabel("Lý do hoàn tiền");
    const confirmation = dialog.getByRole("checkbox", { name: "Tôi xác nhận hoàn tiền mô phỏng." });
    await openRefund.click();
    await expect(submit).toBeDisabled();
    await confirmation.check();
    await expect(submit).toBeDisabled();
    await dialog.getByRole("button", { name: "Quay lại", exact: true }).click();
    await expect(openRefund).toBeVisible();
    expect(posts).toHaveLength(0);
    expect(await fixture.refundSnapshot(order.id)).toEqual(before);

    await openRefund.click();
    const refundReason = "Kết thúc kiểm thử giao diện quản trị";
    await reason.fill(refundReason);
    await expect(confirmation).not.toBeChecked();
    await expect(submit).toBeDisabled();
    await confirmation.check();
    await expect(submit).toBeEnabled();
    expect(posts).toHaveLength(0);
    const [response] = await Promise.all([
      page.waitForResponse((value) => value.request().method() === "POST" && new URL(value.url()).pathname === paymentPath),
      submit.click(),
    ]);
    expect(response.status()).toBe(200);
    const result = (await response.json()).data;
    expect(result).toMatchObject({ orderId: order.id, kind: "REFUND", status: "CONFIRMED", method: "DEMO_QR", amount, simulated: true });
    await expect(dialog.getByRole("heading", { name: "Xác nhận hoàn tiền", exact: true })).toHaveCount(1);
    await expect(dialog.getByText("Đã hủy", { exact: true }).first()).toBeVisible();
    await expect(dialog.getByText("Mã phiếu " + result.voucher, { exact: true })).toBeVisible();
    await expect(openRefund).toHaveCount(0);
    expect(posts).toEqual([{ path: paymentPath, body: {
      action: "cancel", confirmed: true, key: expect.stringMatching(/^[0-9a-f-]{36}$/),
      charge: detail.refundableCharge.id, amount, expectedRemaining: amount, reason: refundReason,
    } }]);
    expect(await fixture.refundSnapshot(order.id)).toEqual({
      status: "CANCELLED", refunds: 1, vouchers: 1, refundAudit: 1, cancelAudit: 1,
      held: 0, released: before.held, onHand: before.onHand,
    });
  } finally {
    await customer.close();
  }
});
