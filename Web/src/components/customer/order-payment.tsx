"use client";

import Image from "next/image";
import { Banknote, QrCode } from "lucide-react";
import { useEffect, useState } from "react";
import { toDataURL } from "qrcode";
import { PaymentReceipts } from "@/components/order-documents";
import { Button } from "@/components/ui/button";
import type { CustomerOrder } from "@/lib/ordering/model";
import type { CustomerPaymentInput, CustomerPaymentResult } from "@/lib/ordering/payment-model";
import { usePaymentSubmission } from "@/lib/ordering/use-payment-submission";

const qrDemoText = "Biển Cà Phê - Mô phỏng - Không thanh toán";

export function OrderPayment({ order, refresh, payOs }: { order: CustomerOrder; refresh: () => void; payOs: boolean }) {
  const [showDemo, setShowDemo] = useState(false);
  const [qrImage, setQrImage] = useState("");
  const [notice, setNotice] = useState("");
  const mutation = usePaymentSubmission<CustomerPaymentInput, CustomerPaymentResult>(`/api/orders/${order.id}/payment`, (result) => {
    setNotice(result && "status" in result && result.status === "FAILED"
      ? "Lần thử mô phỏng thất bại. Bạn có thể thử lại hoặc chọn tiền mặt." : "");
    refresh();
  });
  const online = usePaymentSubmission<{ action: "open" | "check" }, { checkoutUrl?: string; paid?: boolean }>(
    `/api/orders/${order.id}/payos`, (result) => {
      if (result?.checkoutUrl) { window.location.assign(result.checkoutUrl); return; }
      if (result) setNotice(result.paid ? "Đã xác nhận thanh toán." : "payOS chưa xác nhận đủ số tiền.");
      refresh();
    });
  const available = ["PENDING", "ACCEPTED"].includes(order.status) && ["UNPAID", "FAILED"].includes(order.paymentStatus);
  const disabled = mutation.busy || mutation.uncertain || online.busy || online.uncertain;

  useEffect(() => {
    if (!showDemo) return;
    let active = true;
    void toDataURL(qrDemoText, { width: 160, margin: 2, color: { dark: "#3d261d", light: "#ffffff" } })
      .then((url) => { if (active) setQrImage(url); }).catch(() => {});
    return () => { active = false; };
  }, [showDemo]);

  if (!order.payment) {
    return available && <p role="status" className="text-sm text-coffee">
      Thanh toán hiện chưa sẵn sàng. Hãy làm mới trạng thái hoặc báo nhân viên hỗ trợ.
    </p>;
  }
  return <div className="space-y-3">
    {order.payment.payOsReview && <p role="alert" className="text-sm text-destructive">
      Khoản chuyển cần đối soát. Vui lòng báo nhân viên trước khi thanh toán thêm.
    </p>}
    {available && <>
      <div className="flex flex-wrap gap-2">
        {payOs && !order.payment.cashRequested && !order.payment.payOsReview && <Button type="button" className="min-h-11"
          onClick={() => online.submit({ action: "open" })} disabled={disabled}><QrCode aria-hidden="true" /> Thanh toán qua QR code</Button>}
        {!payOs && !order.payment.payOsPending && (
        <Button type="button" variant={showDemo ? "secondary" : "outline"} className="min-h-11" aria-expanded={showDemo}
          onClick={() => setShowDemo(!showDemo)} disabled={disabled}><QrCode aria-hidden="true" /> QR mô phỏng</Button>)}
        {!order.payment.payOsPending && <Button type="button" variant="outline" className="min-h-11" disabled={disabled || order.payment.cashRequested}
          onClick={() => mutation.submit({ method: "CASH" })}><Banknote aria-hidden="true" /> Chọn trả tiền mặt</Button>}
      </div>
      {order.payment.cashRequested && <p role="status" className="text-sm text-coffee">Bạn đã chọn tiền mặt. Vui lòng trả cho thu ngân trước khi hết hạn giữ món.</p>}
      {!payOs && !order.payment.payOsPending && showDemo && <div className="grid justify-items-center gap-3 rounded-lg border border-dashed border-terracotta/50 bg-accent p-4 text-center">
        <p className="font-semibold text-espresso">QR mô phỏng · Không thanh toán được</p>
        {qrImage && <Image alt="QR chứa thông báo mô phỏng" src={qrImage} width={132} height={132} unoptimized className="rounded-md" />}
        <p className="text-sm text-muted-foreground">Mã chỉ chứa văn bản demo. Chọn kết quả để thử quy trình.</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button className="min-h-11" disabled={disabled} onClick={() => mutation.submit({ method: "DEMO_QR", outcome: "success" })}>Mô phỏng thành công</Button>
          <Button variant="outline" className="min-h-11" disabled={disabled} onClick={() => mutation.submit({ method: "DEMO_QR", outcome: "failure" })}>Mô phỏng thất bại</Button>
        </div>
      </div>}
    </>}
    {order.paymentStatus !== "PAID" && (payOs || order.payment.payOsPending) && (available || order.payment.payOsPending) &&
      <Button type="button" variant="outline" className="min-h-11" disabled={disabled}
        onClick={() => online.submit({ action: "check" })}>Kiểm tra với payOS</Button>}
    {online.busy && <p role="status" className="text-sm text-coffee">Đang kết nối payOS…</p>}
    {online.error && <p role="alert" className="text-sm text-destructive">{online.error}</p>}
    {online.uncertain && <Button variant="outline" disabled={online.busy} onClick={() => void online.retry()}>Thử lại payOS</Button>}
    {(notice || mutation.busy) && <p role="status" className="text-sm text-coffee">{mutation.busy ? "Đang ghi nhận giao dịch…" : notice}</p>}
    {mutation.error && <p role="alert" className="text-sm text-destructive">{mutation.error}</p>}
    {mutation.uncertain && <Button variant="outline" disabled={mutation.busy} onClick={() => void mutation.retry()}>Thử lại yêu cầu này</Button>}
    <PaymentReceipts entries={order.payment.entries} />
  </div>;
}
