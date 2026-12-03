"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toaster";
import { ErrorState } from "@/components/ui/state";
import { OrderLines } from "@/components/customer/order-lines";
import { InternalInvoiceView } from "@/components/order-documents";
import type { EmployeeRole } from "@/lib/auth/employee";
import { displayExpiry, menuPrice } from "@/lib/catalog/presentation";
import { orderLabels, paymentLabels, type EmployeeOrder, type OrderStatus, type OrderSummary } from "@/lib/ordering/employee-model";
import { fetchOrderJson } from "@/lib/ordering/http";
import { EmployeeOrderPayment } from "./order-payment";

export function OrderDetail({ order, liveVersion, change, role, close, updated }: {
  order: OrderSummary; liveVersion: number; change: boolean; role: EmployeeRole; close: () => void; updated: () => void;
}) {
  const [detail, setDetail] = useState<EmployeeOrder>();
  const [version, retry] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [reason, setReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [busy, setBusy] = useState(false);
  const { id, updatedAt, paymentStatus } = order;

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const { response, body } = await fetchOrderJson<EmployeeOrder>(`/api/admin/orders/${id}`, { signal: controller.signal });
        if (!response.ok || body.data?.id !== id) throw new Error(body.error?.message ?? "Chưa tải được đúng đơn.");
        if (!controller.signal.aborted) {
          setDetail(body.data);
          setLoadError("");
        }
      } catch (e) {
        if (!controller.signal.aborted) setLoadError(e instanceof Error && e.name === "Error" ? e.message : "Chưa tải được đơn.");
      }
    })();
    return () => controller.abort();
  }, [id, updatedAt, paymentStatus, version, liveVersion]);

  async function move(target: OrderStatus) {
    if (!detail || busy) return;
    setBusy(true);
    setError("");
    try {
      const { response, body } = await fetchOrderJson<{ status: OrderStatus }>(`/api/admin/orders/${id}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expected: detail.status, target, reason }),
      }, 10_000);
      if (!response.ok || !body.data) {
        setError(body.error?.message ?? "Chưa cập nhật được đơn.");
        updated();
        retry((value) => value + 1);
        return;
      }
      if (body.data.status !== target) throw new Error("Unexpected order status");
      toast.success(orderLabels[target]);
      close();
      updated();
    } catch {
      setError("Chưa nhận được kết quả. Hãy kiểm tra trạng thái trước khi thử lại.");
      updated();
      retry((value) => value + 1);
    } finally {
      setBusy(false);
    }
  }

  return <Dialog open onOpenChange={(open) => { if (!open && !busy) close(); }}>
    <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto bg-card sm:max-w-xl">
      <DialogHeader>
        <DialogTitle className="font-display text-2xl">Đơn {order.code}</DialogTitle>
        <DialogDescription>{order.table ? `Bàn ${order.table}` : "Tại quầy"} · {displayExpiry(order.createdAt)} · {order.source === "QR" ? "QR" : "POS"}</DialogDescription>
      </DialogHeader>
      {loadError ? <ErrorState title={loadError}
        action={<Button onClick={() => retry((value) => value + 1)}>Tải lại</Button>} />
        : !detail ? <p role="status" className="text-sm">Đang tải chi tiết…</p> : <>
          <div className="flex flex-wrap gap-2">
            <Badge>{orderLabels[detail.status]}</Badge><Badge variant="secondary">{paymentLabels[detail.paymentStatus]}</Badge>
          </div>
          <OrderLines lines={detail.lines} showUnitPrice />
          <p className="flex justify-between border-t pt-3 font-semibold"><span>Tổng tiền đơn</span><span>{menuPrice(detail.total)}</span></p>
          {(detail.status === "PENDING" || detail.status === "ACCEPTED") && ["UNPAID", "FAILED"].includes(detail.paymentStatus)
            && detail.reservationExpiresAt && (
            <p className="text-xs text-muted-foreground">Hạn giữ nguyên liệu · {displayExpiry(detail.reservationExpiresAt)}</p>
          )}
          <EmployeeOrderPayment order={detail} role={role} updated={() => { updated(); retry((value) => value + 1); }} />
          {detail.invoice && <InternalInvoiceView invoice={detail.invoice} lines={detail.lines} />}
          <section aria-label="Lịch sử đơn" className="border-t pt-3">
            <h3 className="mb-2 text-sm font-semibold">Lịch sử đơn</h3>
            <ol className="space-y-2 border-l pl-4 text-sm">
              {detail.timeline.map((event, index) => <li key={index}>
                <p className="font-medium">{event.expired ? "Đã hủy do hết hạn giữ nguyên liệu" : orderLabels[event.status]}</p>
                <p className="text-xs text-muted-foreground">{displayExpiry(event.at)}{event.employee && ` · ${event.employee}`}</p>
                {event.reason && <p className="break-words">{event.reason}</p>}
              </li>)}
            </ol>
          </section>
          {change && detail.cancellable && (cancelling ? <form className="grid gap-2" onSubmit={(event) => {
            event.preventDefault();
            void move("CANCELLED");
          }}>
            <label className="grid gap-1 text-sm font-medium">
              Lý do hủy
              <textarea value={reason} required maxLength={250} onChange={(e) => setReason(e.target.value)}
                className="rounded-md border border-input bg-background p-3 text-base" />
            </label>
            <div className="flex gap-2">
              <Button type="submit" variant="destructive" disabled={busy || !reason.trim()}>Xác nhận hủy</Button>
              <Button type="button" variant="outline" disabled={busy} onClick={() => setCancelling(false)}>Quay lại</Button>
            </div>
          </form> : <div className="flex flex-wrap gap-2">
            {detail.status === "PENDING" && <Button disabled={busy} onClick={() => void move("ACCEPTED")}>Tiếp nhận đơn</Button>}
            <Button variant="outline" disabled={busy} onClick={() => setCancelling(true)}>Hủy đơn</Button>
          </div>)}
          {change && detail.status === "PENDING" && !detail.cancellable && <Button disabled={busy}
            onClick={() => void move("ACCEPTED")}>Tiếp nhận đơn</Button>}
          {change && detail.status === "ACCEPTED" && (detail.paymentStatus === "PAID"
            ? <ConfirmationDialog title="Bắt đầu pha chế?" confirmLabel="Xác nhận xuất kho"
                description="Nguyên liệu đang giữ cho đơn sẽ được xuất theo công thức đã lưu."
                trigger={<Button disabled={busy}>Bắt đầu pha chế</Button>} onConfirm={() => void move("PREPARING")} />
            : <p className="text-xs text-muted-foreground">Cần xác nhận đủ tiền trước khi pha chế.</p>)}
          {change && detail.status === "PREPARING" && <Button disabled={busy} onClick={() => void move("READY")}>Đã pha chế xong</Button>}
          {change && detail.status === "READY" && <Button disabled={busy} onClick={() => void move("SERVED")}>Xác nhận đã phục vụ</Button>}
          {change && detail.status === "SERVED" && detail.paymentStatus === "PAID" &&
            <ConfirmationDialog title="Hoàn thành đơn?" confirmLabel="Xác nhận hoàn thành"
              description="Hệ thống sẽ phát hành hóa đơn nội bộ và ghi nhận doanh thu, giá vốn theo chứng từ đã lưu."
              trigger={<Button disabled={busy}>Hoàn thành đơn</Button>} onConfirm={() => void move("COMPLETED")} />}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </>}
    </DialogContent>
  </Dialog>;
}
