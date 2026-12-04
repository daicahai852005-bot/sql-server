"use client";

import { ShoppingBag, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/state";
import { menuPrice } from "@/lib/catalog/presentation";
import type { PublicCatalog } from "@/lib/catalog/types";
import { configurationKey, orderLimits, totalLines, type CheckoutResult, type LineSummary, type OrderQuote } from "@/lib/ordering/model";
import { useCart } from "./cart-provider";
import { ProductImage, TableIdentification } from "./customer-parts";
import { LineDescription, OrderLines } from "./order-lines";
import { ProductDetails } from "./product-customization";
import { QuantityControl } from "./quantity-control";
import { SessionUnavailable } from "./session-unavailable";

function priceRows(lines: LineSummary[]) {
  return JSON.stringify(lines.map((line) => JSON.stringify([
    line.name, line.variant, line.quantity, line.unitPrice, line.lineTotal,
    line.toppings.map(({ name, price, quantity }) => JSON.stringify([name, price, quantity])).sort(),
  ])).sort());
}

export function CartView() {
  const cart = useCart();
  const router = useRouter();
  const [review, setReview] = useState<{ key: string; quote: OrderQuote }>();
  const [problem, setProblem] = useState("");
  const [sending, setSending] = useState(false);
  const pending = useRef(false);
  const quote = review?.key === cart.key ? review?.quote : undefined;
  const [menu, setMenu] = useState<PublicCatalog>();
  const scope = cart.session?.id;
  useEffect(() => {
    if (!scope) return;
    const controller = new AbortController();
    fetch("/api/menu", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (response.ok) {
          const body = await response.json() as { data: PublicCatalog };
          if (!controller.signal.aborted) setMenu(body.data);
        }
      }).catch(() => {});
    return () => controller.abort();
  }, [scope]);

  async function submit() {
    if (!cart.session || !cart.key || !cart.lines.length || pending.current) return;
    const { session, key, lines } = cart;
    const estimates = quote?.lines ?? lines.map(({ summary }) => summary);
    const request = { sessionId: session.id, key, items: lines.map(({ item }) => item) };
    pending.current = true;
    setSending(true);
    setProblem("");
    try {
      let approvedQuote = quote?.id ?? null;
      for (let attempt = 0; attempt < 2; attempt++) {
        const response = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...request, quote: approvedQuote }),
        });
        const body = await response.json() as { data?: CheckoutResult; error?: { message: string } };
        if (!response.ok || !body.data) {
          setProblem(body.error?.message ?? "Chưa gửi được đơn. Hãy thử lại.");
          return;
        }
        if (body.data.kind === "order") {
          cart.complete(session.id, key, body.data.order.id);
          router.replace(`/payment?id=${body.data.order.id}`);
          return;
        }
        const nextQuote = body.data.quote;
        if (priceRows(nextQuote.lines) !== priceRows(estimates) || attempt === 1) {
          setReview({ key, quote: nextQuote });
          return;
        }
        approvedQuote = nextQuote.id;
      }
    } catch {
      setProblem("Chưa nhận được kết quả. Hãy thử lại để kiểm tra đơn đã gửi.");
    } finally {
      pending.current = false;
      setSending(false);
    }
  }

  const count = cart.lines.reduce((sum, { item }) => sum + item.quantity, 0);
  return (
    <section className="content-width space-y-6 py-8 sm:py-10">
      <PageHeader title="Giỏ hàng" action={<TableIdentification tableCode={cart.tableCode} />} />
      {cart.status === "loading" ? <p role="status">Đang kiểm tra phiên bàn…</p>
        : cart.status === "unavailable" ? <SessionUnavailable />
        : !cart.lines.length ? (
          <Card className="py-4 shadow-panel">
            <EmptyState title="Giỏ hàng đang trống"
              description={cart.session ? "Chọn món trong thực đơn để bắt đầu." : "Quét mã QR còn hiệu lực tại bàn để thêm món."} icon={ShoppingBag}
              action={<Button asChild className="h-11"><Link href="/menu">Xem thực đơn</Link></Button>} />
          </Card>
        ) : (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(17rem,1fr)]">
            <Card className="divide-y divide-border gap-0 p-0 shadow-panel">
              <fieldset disabled={sending} className="min-w-0 divide-y divide-border">
              {cart.lines.map((line) => {
                const key = configurationKey(line.item);
                const product = menu?.products.find(({ id }) => id === line.item.productId);
                const unit = String(BigInt(line.summary.lineTotal) / BigInt(line.item.quantity));
                return <article key={key} className="grid gap-3 p-4 sm:p-5">
                  <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 sm:gap-4">
                    <ProductImage image={product?.image ?? null} sizes="(min-width: 640px) 80px, 64px"
                      className="size-16 rounded-md sm:size-20" />
                    <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-3 gap-y-1">
                      <div className="min-w-0 flex-1 basis-28">
                        <LineDescription line={line.summary} />
                      </div>
                      <div className="ml-auto text-right text-sm">
                        <p className="font-semibold text-espresso tabular-nums">{menuPrice(line.summary.lineTotal)}</p>
                        <p className="text-muted-foreground">{menuPrice(unit)} / ly</p>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <QuantityControl label={`Số lượng ${line.summary.name}`} value={line.item.quantity}
                      max={Math.min(orderLimits.quantity, orderLimits.units - count + line.item.quantity)}
                      onChange={(quantity) => cart.quantity(key, quantity)} />
                    <div className="flex gap-2">
                      {product && <ProductDetails product={product} edit={line} />}
                      <Button variant="ghost" size="icon" className="size-11 text-destructive"
                        aria-label={`Xóa ${line.summary.name}`} onClick={() => cart.remove(key)}>
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </article>;
              })}
              </fieldset>
            </Card>
            <Card className="gap-4 p-5 shadow-panel">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-semibold text-espresso">{quote ? "Tổng tiền cập nhật" : `Tạm tính · ${count} món`}</h2>
                <p className="text-lg font-semibold text-espresso tabular-nums">{menuPrice(quote?.total ?? totalLines(cart.lines.map(({ summary }) => summary)))}</p>
              </div>
              {quote && <div className="space-y-2 rounded-md bg-secondary p-3 text-sm">
                <p role="status">Thông tin đơn đã được cập nhật. Hãy kiểm tra trước khi xác nhận.</p>
                <OrderLines lines={quote.lines} />
              </div>}
              {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
              {cart.session
                ? <Button type="button" className="h-11" onClick={submit} disabled={sending}>
                    {sending ? "Đang xác nhận…" : "Xác nhận đơn hàng"}
                  </Button>
                : <SessionUnavailable />}
              <ConfirmationDialog title="Xóa toàn bộ giỏ hàng?" description="Toàn bộ món đã chọn sẽ được bỏ khỏi giỏ."
                confirmLabel="Xóa giỏ hàng" onConfirm={cart.clear}
                trigger={<Button className="h-11" variant="outline" disabled={sending}>Xóa giỏ hàng</Button>} />
            </Card>
          </div>
        )}
    </section>
  );
}
