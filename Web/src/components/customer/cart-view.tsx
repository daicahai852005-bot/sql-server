"use client";

import { ShoppingBag, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/state";
import { menuPrice } from "@/lib/catalog/presentation";
import type { PublicCatalog } from "@/lib/catalog/types";
import { configurationKey, orderLimits, totalLines } from "@/lib/ordering/model";
import { useCart } from "./cart-provider";
import { TableIdentification } from "./customer-parts";
import { LineDescription } from "./order-lines";
import { ProductDetails } from "./product-customization";
import { QuantityControl } from "./quantity-control";
import { SessionUnavailable } from "./session-unavailable";

export function CartView() {
  const cart = useCart();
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
              {cart.lines.map((line) => {
                const key = configurationKey(line.item);
                const product = menu?.products.find(({ id }) => id === line.item.productId);
                const unit = String(BigInt(line.summary.lineTotal) / BigInt(line.item.quantity));
                return <article key={key} className="grid gap-3 p-4 sm:p-5">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                    <LineDescription line={line.summary} />
                    <div className="text-right text-sm">
                      <p className="font-semibold text-espresso tabular-nums">{menuPrice(line.summary.lineTotal)}</p>
                      <p className="text-muted-foreground">{menuPrice(unit)} / ly</p>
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
            </Card>
            <Card className="gap-4 p-5 shadow-panel">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-semibold text-espresso">Tạm tính · {count} món</h2>
                <p className="text-lg font-semibold text-espresso tabular-nums">{menuPrice(totalLines(cart.lines.map(({ summary }) => summary)))}</p>
              </div>
              <Button className="h-11" asChild><Link href="/checkout">Kiểm tra đơn</Link></Button>
              <ConfirmationDialog title="Xóa toàn bộ giỏ hàng?" description="Toàn bộ món đã chọn sẽ được bỏ khỏi giỏ."
                confirmLabel="Xóa giỏ hàng" onConfirm={cart.clear}
                trigger={<Button className="h-11" variant="outline">Xóa giỏ hàng</Button>} />
            </Card>
          </div>
        )}
    </section>
  );
}
