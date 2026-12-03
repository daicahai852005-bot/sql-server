import type { NextRequest } from "next/server";
import { accessError, employeeResponse } from "@/lib/auth/api-response";
import { authorizeEmployee } from "@/lib/auth/employee";
import { isUuid } from "@/lib/ordering/model";
import { matchesEmployeeReceipt, paidCancellationOperators, paymentOperators } from "@/lib/ordering/payment-model";
import { parseEmployeePayment, paymentError } from "@/lib/ordering/payment-server";
import { readCheckoutBody, sameOrderOrigin } from "@/lib/ordering/server";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrderOrigin(request)) return accessError("forbidden");
  const input = parseEmployeePayment(await readCheckoutBody(request));
  if (!input) return paymentError("INVALID_PAYMENT");
  const access = await authorizeEmployee(input.action === "cancel" ? paidCancellationOperators : paymentOperators);
  if (access.status !== "allowed") return accessError(access.status);
  const { id: requestedId } = await params;
  if (!isUuid(requestedId)) return paymentError("ORDER_NOT_FOUND");
  const id = requestedId.toLowerCase();
  const { data, error } = input.action === "cash"
    ? await access.supabase.rpc("phase8_confirm_cash", { p_order: id, p_key: input.key })
    : await access.supabase.rpc("phase8_refund", {
      p_order: id, p_key: input.key, p_charge: input.charge, p_amount: input.amount,
      p_expected_remaining: input.expectedRemaining, p_reason: input.reason, p_cancel: input.action === "cancel",
    });
  if (error?.code === "42501") return accessError("forbidden");
  if (error) return paymentError(error.message);
  if (!data || !matchesEmployeeReceipt(data, input)) return accessError("unavailable");

  if (input.action !== "cash") {
    // Verify the committed receipt using the same authenticated client and order UUID.
    const { data: order, error: readError } = await access.supabase.rpc("phase7_order_detail", { p_order: id });
    const receipt = order?.payment?.entries.find((entry) => entry.reference === data.reference);
    if (readError || order?.id !== id || !receipt || !matchesEmployeeReceipt(receipt, input)
      || receipt.voucher !== data.voucher || receipt.method !== data.method || receipt.simulated !== data.simulated
      || (input.action === "cancel" && (order.status !== "CANCELLED" || order.paymentStatus !== "REFUNDED"))) {
      // The client keeps its idempotency key while the outcome is uncertain.
      return accessError("unavailable");
    }
  }
  return employeeResponse({ ...data, orderId: id });
}
