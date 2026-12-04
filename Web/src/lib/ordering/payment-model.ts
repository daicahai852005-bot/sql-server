import type { EmployeeRole } from "@/lib/auth/employee";

export const paymentOperators: readonly EmployeeRole[] = ["ADMIN", "MANAGER", "CASHIER"];
export const paidCancellationOperators: readonly EmployeeRole[] = ["ADMIN", "MANAGER"];

export const paymentMethodLabels = {
  CASH: "Tiền mặt",
  PAYOS: "Chuyển khoản payOS",
  DEMO_QR: "QR mô phỏng",
  DEMO_TRANSFER: "Chuyển khoản mô phỏng",
} as const;

export type PaymentMethod = keyof typeof paymentMethodLabels;
export type PaymentReceipt = {
  kind: "CHARGE" | "REFUND";
  method: PaymentMethod;
  status: "CONFIRMED" | "FAILED";
  simulated: boolean;
  amount: string;
  reference: string;
  at: string | null;
  voucher: string | null;
};
export type PaymentOverview = { cashRequested: boolean; entries: PaymentReceipt[]; payOsPending?: boolean; payOsReview?: boolean };
export type CustomerPaymentResult = PaymentReceipt | { cashRequested: true };
export type RefundableCharge = { id: string; method: PaymentMethod; remaining: string };
export type InternalInvoice = { code: string; issuedAt: string; subtotal: string; total: string };

export type CustomerPaymentInput =
  | { method: "CASH" }
  | { method: "DEMO_QR"; outcome: "success" | "failure" };
export type EmployeePaymentInput =
  | { action: "cash"; confirmed: true }
  | { action: "refund" | "cancel"; confirmed: true; charge: string; amount: string; expectedRemaining: string; reason: string };

export type EmployeePaymentResult = PaymentReceipt & { orderId: string };

export function matchesEmployeeReceipt(receipt: PaymentReceipt, input: EmployeePaymentInput) {
  return receipt.status === "CONFIRMED"
    && typeof receipt.reference === "string" && Boolean(receipt.reference)
    && typeof receipt.voucher === "string" && Boolean(receipt.voucher)
    && (input.action === "cash"
      ? receipt.kind === "CHARGE" && receipt.method === "CASH"
      : receipt.kind === "REFUND" && receipt.amount === input.amount);
}
