"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePaymentSubmission } from "@/lib/ordering/use-payment-submission";
import type { DisbursementInput, ExpenseInput } from "@/lib/accounting/model";

const selectClass = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm";
const resultClass = "break-all rounded-md bg-muted px-3 py-2 text-sm";

function AmountInput() {
  return <label className="grid gap-1.5 text-sm font-medium">Số tiền (VND)
    <Input name="amount" required inputMode="numeric" pattern="[1-9][0-9]{0,18}" maxLength={19} />
  </label>;
}

export function ExpenseForm({ today }: { today: string }) {
  const router = useRouter();
  const [receipt, setReceipt] = useState("");
  const [version, setVersion] = useState(0);
  const mutation = usePaymentSubmission<ExpenseInput, {code: string}>("/api/admin/expenses", (result) => {
    if (!result) return;
    setReceipt(result.code);
    setVersion((value) => value + 1);
    router.refresh();
  }, (result) => typeof result.code === "string" && result.code.startsWith("CP-"));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setReceipt("");
    mutation.submit({ category: String(form.get("category")), amount: String(form.get("amount")),
      date: String(form.get("date")), description: String(form.get("description")) });
  }

  return <details className="rounded-xl border bg-card p-4 shadow-panel sm:p-5">
    <summary className="cursor-pointer font-semibold text-espresso">Ghi nhận chi phí vận hành</summary>
    <form key={version} className="mt-4 grid gap-4" onSubmit={submit}>
      <fieldset className="grid gap-4 sm:grid-cols-3" disabled={mutation.busy || mutation.uncertain}>
        <label className="grid gap-1.5 text-sm font-medium">Nhóm chi phí<Input name="category" required maxLength={80} /></label>
        <AmountInput />
        <label className="grid gap-1.5 text-sm font-medium">Ngày ghi nhận<Input name="date" type="date" required defaultValue={today}
          min="2000-01-01" max={today} /></label>
        <label className="grid gap-1.5 text-sm font-medium sm:col-span-3">Diễn giải
          <Input name="description" required maxLength={250} />
        </label>
        <div className="sm:col-span-3"><Button type="submit">Ghi nhận chi phí</Button></div>
      </fieldset>
      {mutation.error && <p role="alert" className="text-sm text-destructive">{mutation.error}</p>}
      {mutation.uncertain && <Button type="button" variant="outline" disabled={mutation.busy}
        onClick={() => void mutation.retry()}>Thử lại yêu cầu này</Button>}
      {receipt && <p role="status" className={resultClass}>Đã ghi nhận {receipt}</p>}
    </form>
  </details>;
}

export function DisbursementForm() {
  const router = useRouter();
  const [receipt, setReceipt] = useState("");
  const [version, setVersion] = useState(0);
  const mutation = usePaymentSubmission<DisbursementInput, {code: string}>("/api/admin/vouchers", (result) => {
    if (!result) return;
    setReceipt(result.code);
    setVersion((value) => value + 1);
    router.refresh();
  }, (result) => typeof result.code === "string" && result.code.startsWith("PC-A-"));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const kind = form.get("kind");
    if ((kind !== "SUPPLIER_PAYMENT" && kind !== "OPERATING_PAYMENT") || form.get("confirmed") !== "on") return;
    setReceipt("");
    mutation.submit({ kind, code: String(form.get("code")), amount: String(form.get("amount")), confirmed: true });
  }

  return <details className="rounded-xl border bg-card p-4 shadow-panel sm:p-5">
    <summary className="cursor-pointer font-semibold text-espresso">Ghi phiếu chi</summary>
    <form key={version} className="mt-4 grid gap-4" onSubmit={submit}>
      <fieldset className="grid gap-4 sm:grid-cols-3" disabled={mutation.busy || mutation.uncertain}>
        <label className="grid gap-1.5 text-sm font-medium">Nghiệp vụ
          <select name="kind" className={selectClass}>
            <option value="SUPPLIER_PAYMENT">Trả nhà cung cấp</option><option value="OPERATING_PAYMENT">Chi trả vận hành</option>
          </select>
        </label>
        <label className="grid gap-1.5 text-sm font-medium">Mã phiếu nhập hoặc mã chi phí
          <Input name="code" required maxLength={100} />
        </label>
        <AmountInput />
        <label className="flex items-center gap-2 text-sm sm:col-span-3">
          <input type="checkbox" name="confirmed" required className="size-4 accent-coffee" />
          Tôi xác nhận khoản tiền này đã được chi trả.
        </label>
        <div className="sm:col-span-3"><Button type="submit">Ghi phiếu chi</Button></div>
      </fieldset>
      {mutation.error && <p role="alert" className="text-sm text-destructive">{mutation.error}</p>}
      {mutation.uncertain && <Button type="button" variant="outline" disabled={mutation.busy}
        onClick={() => void mutation.retry()}>Thử lại yêu cầu này</Button>}
      {receipt && <p role="status" className={resultClass}>Đã ghi phiếu {receipt}</p>}
    </form>
  </details>;
}
