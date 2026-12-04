import "server-only";
import { NextResponse } from "next/server";
import type { CustomerPaymentInput, CustomerPaymentResult, EmployeePaymentInput } from "./payment-model";
import { isUuid } from "./model";
import { orderingClient, orderingError } from "./server";

type CustomerCommand = { p_hash: string; p_order: string; p_key: string | null };
type CustomerAction = "REQUEST_CASH" | "QR_SUCCESS" | "QR_FAILURE";

interface PaymentProvider<Intent extends CustomerPaymentInput> {
  request(client: NonNullable<ReturnType<typeof orderingClient>>, command: CustomerCommand, intent: Intent):
    PromiseLike<{ data: CustomerPaymentResult | null; error: { message: string } | null }>;
}

function requestPayment(client: NonNullable<ReturnType<typeof orderingClient>>, command: CustomerCommand, action: CustomerAction) {
  return client.rpc("phase8_customer_payment", { ...command, p_action: action });
}

// A future payOS provider can create an external intent. A verified server callback
// must reconcile it under the same order lock. Demo input is never payment proof.
const demoQr: PaymentProvider<Extract<CustomerPaymentInput, { method: "DEMO_QR" }>> = {
  request: (client, command, intent) => requestPayment(client, command, intent.outcome === "success" ? "QR_SUCCESS" : "QR_FAILURE"),
};
const cash: PaymentProvider<Extract<CustomerPaymentInput, { method: "CASH" }>> = {
  request: (client, command) => requestPayment(client, command, "REQUEST_CASH"),
};

export function requestCustomerPayment(client: NonNullable<ReturnType<typeof orderingClient>>, command: CustomerCommand, intent: CustomerPaymentInput) {
  return intent.method === "CASH" ? cash.request(client, command, intent) : demoQr.request(client, command, intent);
}

export function parseCustomerPayment(value: unknown): (CustomerPaymentInput & { key: string | null }) | null {
  if (!value || typeof value !== "object" || !("method" in value)) return null;
  if (value.method === "CASH") return { method: value.method, key: null };
  if (value.method === "DEMO_QR" && "key" in value && isUuid(value.key) && "outcome" in value
    && (value.outcome === "success" || value.outcome === "failure")) {
    return { method: value.method, outcome: value.outcome, key: value.key };
  }
  return null;
}

export function parseEmployeePayment(value: unknown): (EmployeePaymentInput & { key: string }) | null {
  if (!value || typeof value !== "object" || !("key" in value) || !isUuid(value.key)
    || !("action" in value) || !("confirmed" in value) || value.confirmed !== true) return null;
  if (value.action === "cash") return { action: value.action, key: value.key, confirmed: true };
  if ((value.action !== "refund" && value.action !== "cancel") || !("charge" in value) || !isUuid(value.charge)
    || !("amount" in value) || !isPositiveVnd(value.amount)
    || !("expectedRemaining" in value) || !isPositiveVnd(value.expectedRemaining)
    || !("reason" in value) || typeof value.reason !== "string"
    || value.reason.length > 250) return null;
  return { action: value.action, key: value.key, charge: value.charge, amount: value.amount,
    expectedRemaining: value.expectedRemaining, reason: value.reason.trim(), confirmed: true };
}

export function isPositiveVnd(value: unknown): value is string {
  return typeof value === "string" && /^[1-9][0-9]{0,18}$/.test(value) && BigInt(value) <= BigInt("9223372036854775807");
}

const errors = {
  POSITIVE_ORDER_TOTAL_REQUIRED: [422, "Đơn có tổng 0 ₫. Hãy liên hệ nhân viên để hủy đơn và đặt lại."],
  PAYOS_DISABLED: [409, "Thanh toán payOS chưa được bật."],
  PAYOS_PENDING: [409, "Đơn đang chờ thanh toán payOS. Hãy kiểm tra trạng thái trước khi thu tiền."],
  PAYOS_LINK_MISMATCH: [409, "Chưa đối chiếu được thanh toán payOS. Hãy liên hệ nhân viên."],
  INVALID_PAYMENT: [400, "Yêu cầu thanh toán chưa hợp lệ."],
  PAYMENT_CLOSED: [409, "Đơn hiện không nhận thanh toán."],
  ORDER_EXPIRED: [409, "Đơn đã hết hạn giữ nguyên liệu."],
  PAYMENT_CONFLICT: [409, "Đơn đã có khoản thu đang chờ hoặc đã xác nhận. Hãy xem lại trạng thái."],
  PAYMENT_KEY_CONFLICT: [409, "Mã yêu cầu đã dùng cho thao tác khác. Hãy kiểm tra kết quả trước khi thử lại."],
  CASH_NOT_REQUESTED: [409, "Khách chưa chọn trả tiền mặt cho đơn này."],
  REFUND_BLOCKED: [409, "Giao dịch hiện không đủ điều kiện hoàn tiền."],
  REFUND_LIMIT: [409, "Số tiền vượt quá số dư có thể hoàn."],
  REFUND_BALANCE_CHANGED: [409, "Số dư hoàn đã thay đổi. Hãy tải lại đơn và kiểm tra số tiền."],
  REFUND_NEEDS_CANCELLATION: [409, "Người có quyền cần xác nhận hoàn tiền và hủy đơn."],
  REFUND_REASON_REQUIRED: [422, "Nhập lý do hoàn tiền từ 1 đến 250 ký tự."],
} as const;

export function paymentError(code: string) {
  if (!Object.hasOwn(errors, code)) return orderingError(code === "ORDER_NOT_FOUND" ? code : "UNAVAILABLE");
  const [status, message] = errors[code as keyof typeof errors];
  return NextResponse.json({ error: { code, message } }, { status, headers: { "Cache-Control": "private, no-store" } });
}
