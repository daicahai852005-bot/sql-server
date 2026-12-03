"use client";

import { ShoppingBag } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const links = [
  { href: "/", label: "Trang chủ" },
  { href: "/menu", label: "Thực đơn" },
  { href: "/order", label: "Theo dõi đơn" },
];

export function CustomerHeader() {
  const pathname = usePathname();
  const cinematic = pathname === "/";
  return (
    <header className={cn(
      "border-b",
      cinematic ? "absolute inset-x-0 top-0 z-30 border-cream/25 text-cream [--ring:var(--color-beige)]" : "border-border bg-background",
    )}>
      <div className="content-width grid grid-cols-[1fr_auto] items-center gap-x-5 gap-y-0 pt-2.5 md:h-[4.6rem] md:grid-cols-[1fr_auto_1fr] md:pt-0">
        <Brand light={cinematic} prefetch={false} />
        <nav aria-label="Điều hướng khách hàng" className="order-3 col-span-2 flex flex-wrap gap-5 md:order-0 md:col-span-1 md:gap-7">
          {links.map(({ href, label }) => {
            const current = pathname === href;
            return (
              <Link href={href} key={href} prefetch={href === "/" ? false : undefined} aria-current={current ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center border-b-2 border-transparent text-xs font-medium sm:text-sm",
                  cinematic ? "text-cream hover:text-white" : "text-muted-foreground hover:text-espresso",
                  current && (cinematic ? "border-beige font-semibold" : "border-terracotta font-semibold text-espresso"),
                )}>
                {label}
              </Link>
            );
          })}
        </nav>
        <Button asChild variant="outline" className={cn("h-11 justify-self-end bg-transparent", cinematic && "border-cream/50 text-cream hover:bg-cream hover:text-espresso")}>
          <Link href="/cart" aria-current={pathname === "/cart" ? "page" : undefined}>
            <ShoppingBag aria-hidden="true" /> Giỏ hàng
          </Link>
        </Button>
      </div>
    </header>
  );
}
