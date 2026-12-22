"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useState } from "react";
import { fetchOrderJson } from "@/lib/ordering/http";
import { PaymentReceipts } from "@/components/order-documents";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { displayExpiry, menuPrice } from "@/lib/catalog/presentation";
import { paymentLabels } from "@/lib/ordering/employee-model";
import { TableIdentification } from "./customer-parts";
import { OrderPayment } from "./order-payment";
import { SessionUnavailable } from "./session-unavailable";
import { useCustomerOrder } from "./use-customer-order";

export function PaymentView({ orderId, receiptsOnly, payOs }: { orderId?: string | null; receiptsOnly: boolean; payOs: boolean }) {
  const router = useRouter();
  const { id, scope, status, tableCode, order, current, refresh } = useCustomerOrder(orderId, 3000);
  const confirmed = order?.paymentStatus === "PAID";
  const [retry, setRetry] = useState(0);
  const pendingId = !receiptsOnly && !confirmed && order?.payment?.payOsPending && !order.payment.payOsReview
    ? order.id : undefined;
  const reloadOrder = useEffectEvent(refresh);

  // Reconcile on return, independently of the normal order polling. URL parameters are not proof of cancellation.
  useEffect(() => {
    if (!pendingId) return;
    const controller = new AbortController();
    let timer: number | undefined;
    let busy = false;
    async function check(attempt = 0) {
      if (busy || controller.signal.aborted) return;
      busy = true;
      window.clearTimeout(timer);
      try {
        const { body } = await fetchOrderJson<{ paid: boolean }>(`/api/orders/${pendingId}/payos`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "check" }), signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        reloadOrder();
        if (body.data?.paid) return;
      } catch {
        // Keep cash disabled until the server confirms the link is inactive.
      } finally {
        busy = false;
      }
      if (!controller.signal.aborted && attempt < 2) {
        timer = window.setTimeout(() => void check(attempt + 1), 2000 * (attempt + 1));
      }
    }
    const resume = () => void check();
    resume();
    window.addEventListener("pageshow", resume);
    window.addEventListener("focus", resume);
    window.addEventListener("online", resume);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      window.removeEventListener("pageshow", resume);
      window.removeEventListener("focus", resume);
      window.removeEventListener("online", resume);
    };
  }, [pendingId, retry]);
  const confirmedOrder = confirmed && order.status !== "CANCELLED" ? order.id : undefined;

  useEffect(() => {
    if (confirmedOrder && !receiptsOnly) router.replace(`/order?id=${confirmedOrder}`);
  }, [confirmedOrder, receiptsOnly, router]);

  return <section className="content-width space-y-5 py-8 sm:py-10">
    <PageHeader title={receiptsOnly ? "Chứng từ thanh toán" : "Thanh toán"} description={order ? `Đơn ${order.code}` : undefined}
      action={<TableIdentification tableCode={order?.table ?? tableCode} />} />
    {status === "loading" || (scope && id && !current) ? <p role="status">Đang tải thông tin thanh toán…</p>
      : status === "unavailable" ? <SessionUnavailable />
      : order ? <Card className="max-w-xl gap-4 p-5 shadow-panel sm:p-6">
          <dl className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-espresso">
              <dt className="font-semibold">Tổng tiền</dt>
              <dd className="text-xl font-semibold tabular-nums">{menuPrice(order.total)}</dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <dt>Trạng thái thanh toán</dt><dd className="font-medium">{paymentLabels[order.paymentStatus]}</dd>
            </div>
          </dl>
          {confirmedOrder && !receiptsOnly ? <p role="status" className="text-sm text-success">Đã thanh toán. Đang mở trang theo dõi đơn…</p>
            : <>
                {order.status === "CANCELLED" && <p role="status" className="text-sm text-destructive">Đơn đã hủy.</p>}
                {receiptsOnly ? <PaymentReceipts entries={order.payment?.entries ?? []} />
                  : <OrderPayment key={order.id} order={order} refresh={refresh} payOs={payOs} />}
                {!receiptsOnly && ["PENDING", "ACCEPTED"].includes(order.status) && order.reservationExpiresAt &&
                  <p className="text-sm text-muted-foreground">Hạn giữ món · {displayExpiry(order.reservationExpiresAt)}</p>}
              </>}
          {current?.problem && <p role="alert" className="text-sm text-destructive">{current.problem}</p>}
          {receiptsOnly || order.status === "CANCELLED" || confirmed
            ? <Button asChild variant="outline" className="h-11"><Link href={`/order?id=${order.id}`}>Theo dõi đơn</Link></Button>
            : <Button variant="outline" className="h-11" onClick={() => { refresh(); setRetry((value) => value + 1); }}>Làm mới trạng thái</Button>}
        </Card>
      : <Card className="max-w-xl gap-3 p-5 shadow-panel">
          <p role={id || orderId === null ? "alert" : "status"}>{current?.problem ?? (id || orderId === null ? "Không tìm thấy đơn trong phiên bàn." : "Bạn chưa có đơn để thanh toán.")}</p>
          <Button asChild variant="outline" className="h-11"><Link href="/menu">Về thực đơn</Link></Button>
        </Card>}
  </section>;
}
