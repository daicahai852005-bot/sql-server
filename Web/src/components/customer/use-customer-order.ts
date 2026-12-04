"use client";

import { useEffect, useState } from "react";
import type { CustomerOrder } from "@/lib/ordering/model";
import { fetchOrderJson } from "@/lib/ordering/http";
import { useCart } from "./cart-provider";

type Seen = { id: string; scope: string; order: CustomerOrder | null; problem?: string };

export function useCustomerOrder(orderId: string | null | undefined, interval = 8000) {
  const { session, status, tableCode, lastOrderId } = useCart();
  const id = orderId === undefined ? lastOrderId : orderId ?? undefined;
  const scope = session?.id;
  const [seen, setSeen] = useState<Seen>();
  const [refresh, setRefresh] = useState(0);
  const current = seen?.id === id && seen?.scope === scope ? seen : undefined;
  const order = current?.order;

  useEffect(() => {
    if (!scope || !id) return;
    const controller = new AbortController();
    let timer: number | undefined;
    let running = false;
    async function fetchOrder() {
      if (!scope || !id || running || controller.signal.aborted) return;
      window.clearTimeout(timer);
      running = true;
      let again = true;
      try {
        const { response, body: { data, error } } = await fetchOrderJson<CustomerOrder>(
          `/api/orders/${encodeURIComponent(id)}`, { signal: controller.signal });
        if (controller.signal.aborted) return;
        again = response.status !== 401 && response.status !== 404 && !["COMPLETED", "CANCELLED"].includes(data?.status ?? "");
        setSeen((previous) => ({ id, scope, order: data ?? (response.status >= 500 && previous?.id === id
          && previous.scope === scope ? previous.order : null), problem: error?.message }));
      } catch {
        if (!controller.signal.aborted) setSeen((previous) => ({ id, scope,
          order: previous?.id === id && previous.scope === scope ? previous.order : null,
          problem: "Mất kết nối. Đang thử tải lại trạng thái đơn." }));
      } finally {
        running = false;
        if (again && !controller.signal.aborted) timer = window.setTimeout(fetchOrder, interval);
      }
    }
    void fetchOrder();
    window.addEventListener("online", fetchOrder);
    window.addEventListener("focus", fetchOrder);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      window.removeEventListener("online", fetchOrder);
      window.removeEventListener("focus", fetchOrder);
    };
  }, [id, scope, refresh, interval]);

  return { id, scope, status, tableCode, current, order, refresh: () => setRefresh((value) => value + 1) };
}
