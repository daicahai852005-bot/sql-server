"use client";

import { ShoppingBag } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { menuPrice } from "@/lib/catalog/presentation";
import { totalLines } from "@/lib/ordering/model";
import { useCart } from "./cart-provider";

export function StickyCartBar() {
  const { lines } = useCart();
  const quantity = lines.reduce((sum, { item }) => sum + item.quantity, 0);
  return (
    <div className="sticky bottom-0 z-20 border-t border-border bg-background py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      <div className="content-width flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5" aria-live="polite">
          <ShoppingBag aria-hidden="true" className="hidden size-5 shrink-0 text-coffee sm:block" />
          <div>
            <p className="text-sm font-semibold text-espresso">Giỏ hàng</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{quantity ? `${quantity} món · ${menuPrice(totalLines(lines.map(({ summary }) => summary)))}` : "Chưa có món"}</p>
          </div>
        </div>
        <Button asChild className="h-11"><Link href="/cart">Xem giỏ hàng</Link></Button>
      </div>
    </div>
  );
}
