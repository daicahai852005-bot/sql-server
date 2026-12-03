"use client";

import { useState } from "react";
import type { EmployeeRole } from "@/lib/auth/employee";
import { menuPrice } from "@/lib/catalog/presentation";
import type { EmployeeOrder } from "@/lib/ordering/employee-model";
import {
  matchesEmployeeReceipt, paidCancellationOperators, paymentMethodLabels, paymentOperators,
  type EmployeePaymentInput, type EmployeePaymentResult, type RefundableCharge,
} from "@/lib/ordering/payment-model";
import { usePaymentSubmission } from "@/lib/ordering/use-payment-submission";
import { PaymentReceipts } from "@/components/order-documents";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";

type Draft = { action: "cash" } | { action: "refund" | "cancel"; charge: RefundableCharge };

export function EmployeeOrderPayment({ order, role, updated }: { order: EmployeeOrder; role: EmployeeRole; updated: () => void }) {
  const [draft, setDraft] = useState<Draft>();
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const mutation = usePaymentSubmission<EmployeePaymentInput, EmployeePaymentResult>(`/api/admin/orders/${order.id}/payment`, (result) => {
    if (result) {
      toast.success(result.kind === "CHARGE" ? "Đã ghi nhận tiền mặt" : "Đã ghi nhận hoàn tiền");
      setDraft(undefined);
    }
    updated();
  }, (result, input) => result.orderId === order.id && matchesEmployeeReceipt(result, input));
  if (!order.payment) return null;
  const operator = paymentOperators.includes(role);
  const awaitingMoney = ["UNPAID", "FAILED"].includes(order.paymentStatus) && ["PENDING", "ACCEPTED"].includes(order.status);
  const canConfirmCash = operator && awaitingMoney && (order.payment.cashRequested || order.source === "POS");
  const charge = operator && order.refundableCharge && BigInt(order.refundableCharge.remaining) > BigInt(0) ? order.refundableCharge : null;
  const completed = order.status === "COMPLETED";
  const beforePreparation = order.status === "PENDING" || order.status === "ACCEPTED";
  const showCashRequest = order.payment.cashRequested && awaitingMoney;
  const lockForm = mutation.busy || mutation.uncertain;
  const chosenAmount = draft?.action === "refund" ? amount : draft?.action === "cancel" ? draft.charge.remaining : order.total;
  const refundAmountValid = draft?.action !== "refund"
    || (/^[1-9][0-9]{0,18}$/.test(amount)
      && BigInt(amount) <= BigInt(draft.charge.remaining) - BigInt(completed ? 0 : 1));

  function choose(next: Draft) {
    setDraft(next);
    setAmount("");
    setReason("");
    setConfirmed(false);
  }

  return <section aria-label="Thanh toán của đơn" className="grid gap-3 rounded-lg border bg-muted/40 p-3">
    <h3 className="text-sm font-semibold text-espresso">Thu và hoàn tiền</h3>
    <PaymentReceipts entries={order.payment.entries} />
    {showCashRequest && <p className="text-sm text-coffee">Khách chọn trả tiền mặt · {menuPrice(order.total)}</p>}
    {!draft && <div className="flex flex-wrap gap-2">
      {canConfirmCash && <Button onClick={() => choose({ action: "cash" })} disabled={lockForm}>Ghi nhận thu tiền mặt</Button>}
      {charge && (completed || (beforePreparation && BigInt(charge.remaining) > BigInt(1))) &&
        <Button variant="outline" onClick={() => choose({ action: "refund", charge })} disabled={lockForm}>
          {completed ? "Hoàn tiền" : "Hoàn một phần"}
        </Button>}
      {charge && !completed && paidCancellationOperators.includes(role) &&
        <Button variant="outline" onClick={() => choose({ action: "cancel", charge })} disabled={lockForm}>Hoàn tiền và hủy đơn</Button>}
      {!canConfirmCash && !charge && !showCashRequest && order.payment.entries.length === 0
        && <p className="text-sm text-muted-foreground">Chưa có giao dịch xác nhận.</p>}
    </div>}
    {draft && <form className="grid gap-3 border-t pt-3" onSubmit={(event) => {
      event.preventDefault();
      if (!confirmed || !refundAmountValid || lockForm) return;
      mutation.submit(draft.action === "cash" ? { action: "cash", confirmed: true } : {
        action: draft.action, confirmed: true, charge: draft.charge.id, amount: chosenAmount,
        expectedRemaining: draft.charge.remaining, reason,
      });
    }}>
      <fieldset className="grid gap-3" disabled={lockForm}>
        {draft.action === "cash" ? <p className="text-sm font-semibold">Số tiền cần xác nhận · {menuPrice(order.total)}</p> : <>
          <p className="text-sm">{paymentMethodLabels[draft.charge.method]} · Số dư có thể hoàn {menuPrice(draft.charge.remaining)}</p>
          {draft.action === "cancel" && !beforePreparation && <p className="text-sm text-muted-foreground">
            Nguyên liệu đã xuất sẽ được ghi nhận vào hao tổn.
          </p>}
          {draft.action === "refund" && completed && <p className="text-sm text-muted-foreground">
            Giao dịch sẽ phát hành chứng từ điều chỉnh doanh thu cho hóa đơn này.
          </p>}
          {draft.action === "refund" && <label className="grid gap-1 text-sm">
            Số tiền hoàn (VND)
            <Input required inputMode="numeric" pattern="[1-9][0-9]{0,18}" maxLength={19} value={amount}
              onChange={(event) => setAmount(event.target.value)} />
          </label>}
          <label className="grid gap-1 text-sm">
            Lý do hoàn tiền
            <textarea required maxLength={250} value={reason} onChange={(event) => setReason(event.target.value)}
              className="rounded-md border border-input bg-background p-3 text-base" />
          </label>
        </>}
        <label className="flex items-center gap-2 text-sm">
          <input className="size-4 accent-coffee" type="checkbox" required checked={confirmed}
            onChange={(event) => setConfirmed(event.target.checked)} />
          {draft.action === "cash" ? "Tôi đã nhận đủ tiền mặt." : draft.charge.method === "CASH"
            ? "Tôi đã trả lại tiền mặt cho khách." : "Tôi xác nhận hoàn tiền mô phỏng."}
        </label>
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant={draft.action === "cancel" ? "destructive" : "default"}
          disabled={lockForm || !confirmed || !refundAmountValid || (draft.action !== "cash" && !reason.trim())}>
          {draft.action === "cash" ? "Xác nhận đã thu" : draft.action === "cancel" ? "Xác nhận hoàn và hủy"
            : completed ? "Xác nhận hoàn tiền" : "Xác nhận hoàn một phần"}
        </Button>
        <Button type="button" variant="outline" disabled={lockForm} onClick={() => setDraft(undefined)}>Quay lại</Button>
      </div>
    </form>}
    {mutation.busy && <p role="status" className="text-sm text-muted-foreground">Đang ghi nhận giao dịch…</p>}
    {mutation.error && <p role="alert" className="text-sm text-destructive">{mutation.error}</p>}
    {mutation.uncertain && <Button variant="outline" disabled={mutation.busy} onClick={() => void mutation.retry()}>Thử lại yêu cầu này</Button>}
  </section>;
}
