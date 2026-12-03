"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/state";
import { menuPrice } from "@/lib/catalog/presentation";
import { totalLines, type CheckoutResult, type LineSummary, type OrderQuote } from "@/lib/ordering/model";
import { useCart } from "./cart-provider";
import { TableIdentification } from "./customer-parts";
import { OrderLines } from "./order-lines";
import { SessionUnavailable } from "./session-unavailable";

function priceRows(lines: LineSummary[]) {
  return JSON.stringify(lines.map((line) => JSON.stringify([
    line.name, line.variant, line.quantity, line.unitPrice,
    line.toppings.map(({ name, price, quantity }) => JSON.stringify([name, price, quantity])).sort(),
  ])).sort());
}

export function CheckoutView() {
  const cart = useCart();
  const router = useRouter();
  const [review, setReview] = useState<{ key: string; quote: OrderQuote; difference: boolean }>();
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const pending = useRef(false);
  const quote = review?.key === cart.key ? review : null;
  const estimates = cart.lines.map(({ summary }) => summary);
  const previousTotal = totalLines(estimates);

  async function submit() {
    if (!cart.session || !cart.key || !cart.lines.length || pending.current) return;
    pending.current = true;
    setSending(true);
    setError("");
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: cart.session.id, key: cart.key, items: cart.lines.map(({ item }) => item),
          quote: quote?.quote.id ?? null,
        }),
      });
      const body = await response.json() as { data?: CheckoutResult; error?: { message: string } };
      if (!response.ok || !body.data) {
        setError(body.error?.message ?? "Chưa gửi được đơn. Hãy thử lại.");
        return;
      }
      if (body.data.kind === "quote") {
        setReview({
          key: cart.key, quote: body.data.quote,
          difference: priceRows(quote?.quote.lines ?? estimates) !== priceRows(body.data.quote.lines),
        });
        return;
      }
      cart.complete(cart.session.id, cart.key, body.data.order.id);
      router.replace(`/order?id=${body.data.order.id}`);
    } catch {
      setError("Chưa nhận được kết quả. Thử lại để kiểm tra đơn đã gửi.");
    } finally {
      setSending(false);
      pending.current = false;
    }
  }

  return (
    <section className="content-width space-y-6 py-8 sm:py-10">
      <PageHeader title="Xác nhận đặt món" action={<TableIdentification tableCode={cart.tableCode} />} />
      {cart.status === "loading" ? <p role="status">Đang kiểm tra phiên bàn…</p>
        : cart.status === "unavailable" ? <SessionUnavailable />
        : !cart.session || !cart.lines.length ? (
          <Card className="p-4 shadow-panel">
            <EmptyState title={cart.session ? "Chưa có món trong đơn" : "Cần phiên bàn hợp lệ"}
              description={cart.session ? undefined : "Hãy quét lại mã QR tại bàn để xác nhận đơn."}
              action={<Button asChild className="h-11"><Link href="/menu">Xem thực đơn</Link></Button>} />
          </Card>
        ) : (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(18rem,1fr)]">
            <Card className="gap-1 p-5 shadow-panel">
              <h2 className="font-semibold text-espresso">Món đã chọn</h2>
              <OrderLines lines={quote?.quote.lines ?? estimates} />
              <Link href="/cart" className="w-fit rounded text-sm font-medium text-coffee underline underline-offset-4">Chỉnh sửa giỏ hàng</Link>
            </Card>
            <Card className="gap-4 p-5 shadow-panel">
              <dl className="flex flex-wrap items-center justify-between gap-2 text-espresso">
                <dt className="font-semibold">{quote ? "Tổng tiền xác nhận" : "Tạm tính"}</dt>
                <dd className="text-xl font-semibold tabular-nums">{menuPrice(quote?.quote.total ?? previousTotal)}</dd>
              </dl>
              {quote?.difference && <p role="status" className="rounded-md border border-border bg-secondary px-3 py-2 text-sm">
                Giá đã thay đổi. Hãy kiểm tra tổng tiền mới trước khi xác nhận.
              </p>}
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
              <Button className="h-11" onClick={submit} disabled={sending}>
                {sending ? "Đang xử lý…" : quote ? "Xác nhận đặt món" : "Kiểm tra giá và tồn kho"}
              </Button>
              {quote && <p className="text-sm text-muted-foreground">Đơn mới ở trạng thái chưa thanh toán.</p>}
            </Card>
          </div>
        )}
    </section>
  );
}
