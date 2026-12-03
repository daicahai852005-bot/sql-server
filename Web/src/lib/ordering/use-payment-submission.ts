"use client";

import { useRef, useState } from "react";
import { fetchOrderJson, newOperationKey } from "./http";

export function usePaymentSubmission<Input extends object, Result>(
  url: string,
  settled: (result?: Result) => void,
  acceptsResult?: (result: Result, input: Input) => boolean,
) {
  const pending = useRef<(Input & { key: string }) | null>(null);
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState("");

  async function send() {
    const input = pending.current;
    if (running.current || !input) return;
    running.current = true;
    setBusy(true);
    setError("");
    try {
      const { response, body } = await fetchOrderJson<Result>(url, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input),
      }, 10_000);
      if (response.status >= 500 || (response.ok && (!body.data || body.error
        || (acceptsResult && !acceptsResult(body.data, input))))) throw new Error("Unconfirmed request");
      pending.current = null;
      setUncertain(false);
      if (!response.ok) {
        setError(body.error?.message ?? "Giao dịch chưa thực hiện được.");
        settled();
        return;
      }
      settled(body.data);
    } catch {
      setUncertain(true);
      setError("Chưa nhận được kết quả. Thử lại yêu cầu này để giữ nguyên mã giao dịch.");
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  function submit(input: Input) {
    if (running.current || pending.current) return;
    pending.current = { ...input, key: newOperationKey() };
    void send();
  }

  return { busy, uncertain, error, submit, retry: send };
}
