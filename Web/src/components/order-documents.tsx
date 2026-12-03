import { Card } from "@/components/ui/card";
import { OrderLines } from "@/components/customer/order-lines";
import { displayExpiry, menuPrice } from "@/lib/catalog/presentation";
import type { LineSummary } from "@/lib/ordering/model";
import { paymentMethodLabels, type InternalInvoice, type PaymentReceipt } from "@/lib/ordering/payment-model";

export function PaymentReceipts({ entries }: { entries: PaymentReceipt[] }) {
  if (!entries.length) return null;
  return <section aria-label="Chứng từ thanh toán" className="space-y-2">
    {entries.map((entry) => <Card key={entry.reference} className="gap-1 rounded-lg bg-background p-3 text-sm shadow-none">
      <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 font-semibold text-espresso">
        <h3>{entry.kind === "CHARGE" ? "Xác nhận thanh toán" : "Xác nhận hoàn tiền"}</h3>
        <span className="tabular-nums">{menuPrice(entry.amount)}</span>
      </div>
      <p className="text-muted-foreground">{paymentMethodLabels[entry.method]}{entry.simulated && " · Không phát sinh tiền thật"}</p>
      {entry.at && <time className="text-xs text-muted-foreground" dateTime={entry.at}>{displayExpiry(entry.at)}</time>}
      {entry.voucher && <p className="break-all text-xs text-muted-foreground">Mã phiếu {entry.voucher}</p>}
    </Card>)}
  </section>;
}

export function InternalInvoiceView({ invoice, lines }: { invoice: InternalInvoice; lines: LineSummary[] }) {
  return <Card className="gap-3 p-5 shadow-panel">
    <header>
      <h2 className="text-lg font-semibold text-espresso">Hóa đơn nội bộ</h2>
      <p className="break-words text-sm text-muted-foreground">{invoice.code} · {displayExpiry(invoice.issuedAt)}</p>
    </header>
    <OrderLines lines={lines} showUnitPrice />
    <dl className="space-y-1 border-t pt-3 text-sm tabular-nums">
      <div className="flex justify-between gap-3"><dt>Cộng tiền món</dt><dd>{menuPrice(invoice.subtotal)}</dd></div>
      <div className="flex justify-between gap-3 font-semibold text-espresso"><dt>Tổng hóa đơn</dt><dd>{menuPrice(invoice.total)}</dd></div>
    </dl>
  </Card>;
}
