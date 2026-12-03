import type { ReactNode } from "react";
import Link from "next/link";
import { sqlServerMode } from "@/lib/sqlserver/db";
import { Brand } from "@/components/brand";
import { CustomerHeader } from "@/components/customer/customer-header";
import { CartProvider } from "@/components/customer/cart-provider";

export default function CustomerLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#customer-content" className="sr-only z-50 rounded-md bg-card px-4 py-3 focus:not-sr-only focus:absolute focus:top-3 focus:left-3">Đến nội dung</a>
      <CustomerHeader />
      <main id="customer-content" tabIndex={-1} className="flex-1 outline-none"><CartProvider>{children}</CartProvider></main>
      <footer className="border-t border-border bg-muted">
        <div className="content-width flex flex-wrap items-center justify-between gap-3 py-5">
          <Brand prefetch={false} />
          {!sqlServerMode && <Link href="/admin" className="inline-flex min-h-11 items-center rounded-sm text-sm font-medium text-coffee hover:underline">Cổng nhân viên</Link>}
        </div>
      </footer>
    </div>
  );
}
