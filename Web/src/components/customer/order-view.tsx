"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { displayExpiry, menuPrice } from "@/lib/catalog/presentation";
import type { CustomerOrder } from "@/lib/ordering/model";
import { orderLabels } from "@/lib/ordering/employee-model";
import { fetchOrderJson } from "@/lib/ordering/http";
import { useCart } from "./cart-provider";
import { TableIdentification } from "./customer-parts";
import { OrderLines } from "./order-lines";
import { OrderPayment } from "./order-payment";
import { OrderStatus } from "./order-status";
import { SessionUnavailable } from "./session-unavailable";
import { InternalInvoiceView } from "@/components/order-documents";

type Seen = { id: string; scope: string; order: CustomerOrder | null; problem?: string };

export function OrderView({ orderId }: { orderId?: string }) {
  const { session, status, tableCode, lastOrderId } = useCart();
  const id = orderId ?? lastOrderId;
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
        if (again && !controller.signal.aborted) timer = window.setTimeout(fetchOrder, 8000);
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
  }, [id, scope, refresh]);

  return <section className="content-width space-y-6 py-8 sm:py-10">
    <PageHeader title={order ? `Đơn ${order.code}` : "Theo dõi đơn"} action={<TableIdentification tableCode={order?.table ?? tableCode} />} />
    {status === "loading" || (scope && id && !current) ? <p role="status">Đang tải đơn…</p>
      : status === "unavailable" ? <SessionUnavailable /> : order ? <>
        <Card className="gap-3 p-5 shadow-panel">
          <h2 className="font-semibold text-espresso">Món đã đặt</h2>
          <OrderLines lines={order.lines} />
          <dl className="flex items-center justify-between gap-3 border-t border-border pt-3 font-semibold text-espresso">
            <dt>Tổng tiền</dt><dd className="tabular-nums">{menuPrice(order.total)}</dd>
          </dl>
        </Card>
        <OrderStatus status={order.status} payment={order.paymentStatus}>
          <OrderPayment key={order.id} order={order} refresh={() => setRefresh((value) => value + 1)} />
        </OrderStatus>
        {order.invoice && <InternalInvoiceView invoice={order.invoice} lines={order.lines} />}
        {current?.problem && <p role="alert" className="text-sm text-destructive">{current.problem}</p>}
        {order.timeline && <Card className="gap-3 p-5 shadow-panel">
          <h2 className="text-sm font-semibold text-espresso">Lịch sử đơn hàng</h2>
          <ol className="space-y-2 border-l pl-4 text-sm">
            {order.timeline.map((event, index) => <li key={index}>
              <p>{event.expired ? "Đã hủy do hết hạn giữ nguyên liệu" : orderLabels[event.status]}</p>
              <time className="text-xs text-muted-foreground" dateTime={event.at}>{displayExpiry(event.at)}</time>
            </li>)}
          </ol>
          {order.updatedAt && <p className="text-xs text-muted-foreground">Cập nhật lần cuối · {displayExpiry(order.updatedAt)}</p>}
        </Card>}
        {(order.status === "PENDING" || order.status === "ACCEPTED") && ["UNPAID", "FAILED"].includes(order.paymentStatus) && order.reservationExpiresAt && (
          <p className="text-sm text-muted-foreground">Hạn giữ nguyên liệu · {displayExpiry(order.reservationExpiresAt)}</p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button className="h-11" variant="outline" onClick={() => setRefresh((value) => value + 1)}>Làm mới trạng thái</Button>
          <Button className="h-11" asChild><Link href="/menu">Về thực đơn</Link></Button>
        </div>
      </> : <>
        {id ? <p role="alert" className="rounded-lg border border-border bg-card p-4 text-sm">
          {current?.problem ?? "Phiên bàn đã hết hiệu lực. Hãy quét lại mã QR tại bàn."}
        </p> : <p className="text-muted-foreground">Chưa có đơn để theo dõi.</p>}
        {id && scope && <Button className="h-11" variant="outline" onClick={() => setRefresh((value) => value + 1)}>Thử lại</Button>}
        {!id && <OrderStatus />}
      </>}
  </section>;
}
