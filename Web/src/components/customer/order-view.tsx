"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { displayExpiry, menuPrice } from "@/lib/catalog/presentation";
import { orderLabels } from "@/lib/ordering/employee-model";
import { useCustomerOrder } from "./use-customer-order";
import { TableIdentification } from "./customer-parts";
import { OrderLines } from "./order-lines";
import { OrderStatus } from "./order-status";
import { SessionUnavailable } from "./session-unavailable";
import { InternalInvoiceView } from "@/components/order-documents";

export function OrderView({ orderId }: { orderId?: string }) {
  const { id, scope, status, tableCode, current, order, refresh } = useCustomerOrder(orderId);

  return <section className="content-width space-y-6 py-8 sm:py-10">
    <PageHeader title={order ? `Đơn ${order.code}` : "Theo dõi đơn"} action={<TableIdentification tableCode={order?.table ?? tableCode} />} />
    {status === "loading" || (scope && id && !current) ? <p role="status">Đang tải đơn…</p>
      : status === "unavailable" ? <SessionUnavailable /> : order ? <>
        <OrderStatus status={order.status} />
        <Card className="gap-3 p-5 shadow-panel">
          <h2 className="font-semibold text-espresso">Món đã đặt</h2>
          <OrderLines lines={order.lines} />
          <dl className="flex items-center justify-between gap-3 border-t border-border pt-3 font-semibold text-espresso">
            <dt>Tổng tiền</dt><dd className="tabular-nums">{menuPrice(order.total)}</dd>
          </dl>
        </Card>
        {order.invoice && <InternalInvoiceView invoice={order.invoice} lines={order.lines} />}
        {current?.problem && <p role="alert" className="text-sm text-destructive">{current.problem}</p>}
        {order.timeline && <Card className="gap-3 p-5 shadow-panel">
          <h2 className="text-sm font-semibold text-espresso">Lịch sử đơn hàng</h2>
          <ol className="space-y-2 border-l pl-4 text-sm">
            {order.timeline.filter((event) => event.status !== "ACCEPTED" && event.status !== "READY").map((event, index) => <li key={index}>
              <p>{event.expired ? "Đã hủy do hết hạn giữ nguyên liệu" : event.status === "PENDING" ? "Đã đặt đơn" : orderLabels[event.status]}</p>
              <time className="text-xs text-muted-foreground" dateTime={event.at}>{displayExpiry(event.at)}</time>
            </li>)}
          </ol>
          {order.updatedAt && <p className="text-xs text-muted-foreground">Cập nhật lần cuối · {displayExpiry(order.updatedAt)}</p>}
        </Card>}

        <div className="flex flex-wrap gap-2">
          <Button className="h-11" variant="outline" onClick={refresh}>Làm mới trạng thái</Button>
          {["PENDING", "ACCEPTED"].includes(order.status) && order.paymentStatus !== "PAID" &&
            <Button className="h-11" asChild><Link href={`/payment?id=${order.id}`}>Đến trang thanh toán</Link></Button>}
          {order.payment?.entries.length ? <Button className="h-11" variant="outline" asChild>
            <Link href={`/payment?id=${order.id}&view=receipts`}>Chứng từ thanh toán</Link>
          </Button> : null}
          <Button className="h-11" variant="outline" asChild><Link href="/menu">Về thực đơn</Link></Button>
        </div>
      </> : <>
        {id ? <p role="alert" className="rounded-lg border border-border bg-card p-4 text-sm">
          {current?.problem ?? "Phiên bàn đã hết hiệu lực. Hãy quét lại mã QR tại bàn."}
        </p> : <p className="text-muted-foreground">Chưa có đơn để theo dõi.</p>}
        {id && scope && <Button className="h-11" variant="outline" onClick={refresh}>Thử lại</Button>}
        {!id && <OrderStatus />}
      </>}
  </section>;
}
