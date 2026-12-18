import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { TableIdentification } from "@/components/customer/customer-parts";
import { CustomerAssistant } from "@/components/customer/customer-assistant";
import { customerAssistantOrigin } from "@/lib/customer-assistant-site";
import { StickyCartBar } from "@/components/customer/cart-bar";
import { MenuBrowser } from "@/components/customer/menu-browser";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { customerCookie, readPublicMenu, resolveTableToken } from "@/lib/catalog/public";

export const metadata: Metadata = { title: "Thực đơn | Biển Cà Phê", referrer: "no-referrer" };

const sessionMessages = {
  invalid: "Mã QR của bàn không hợp lệ.",
  closed: "Phiên của bàn đã đóng.",
  expired: "Phiên của bàn đã hết hạn.",
  unavailable: "Chưa thể xác minh mã QR của bàn.",
} as const;

type MenuPageProps = { searchParams: Promise<{ session?: string | string[] }> };

async function MenuContent({ searchParams }: MenuPageProps) {
  await connection();
  const [session, query, menu, requestHeaders] = await Promise.all([
    cookies().then((jar) => {
      const token = jar.get(customerCookie)?.value;
      return token ? resolveTableToken(token) : null;
    }),
    searchParams, readPublicMenu(), headers(),
  ]);
  const showAssistant = customerAssistantOrigin(requestHeaders.get("host"));
  const marker = query.session;
  const status = session?.status ?? (typeof marker === "string" && Object.hasOwn(sessionMessages, marker)
    ? marker as keyof typeof sessionMessages
    : null);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-5">
        <h1 className="font-display text-4xl leading-tight font-semibold text-espresso sm:text-5xl">Thực đơn</h1>
        <TableIdentification tableCode={session?.status === "valid" ? session.code : undefined} />
      </div>
      {showAssistant && <CustomerAssistant avatar="/images/hien/chatbot-latte.png" />}
      {status && status !== "valid" && (
        <p role="status" className="rounded-lg border border-border bg-card px-4 py-3 text-sm text-espresso">
          {sessionMessages[status]} Vui lòng liên hệ nhân viên để nhận mã mới. Bạn vẫn có thể xem thực đơn.
        </p>
      )}
      {menu ? (
        <MenuBrowser menu={menu} />
      ) : (
        <div className="space-y-3 rounded-lg border border-border bg-card p-5">
          <p role="alert" className="text-sm text-espresso">Chưa tải được thực đơn. Vui lòng thử lại sau.</p>
          <Button asChild variant="outline"><Link href="/menu">Tải lại thực đơn</Link></Button>
        </div>
      )}
    </>
  );
}

export default function MenuPage(props: MenuPageProps) {
  return (
    <>
      <section className="content-width min-h-[65dvh] space-y-6 py-7 sm:py-10">
        <Suspense fallback={
          <div role="status" aria-label="Đang tải thực đơn" className="space-y-5">
            <Skeleton className="h-12 w-44" />
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-64" />)}
            </div>
          </div>
        }>
          <MenuContent searchParams={props.searchParams} />
        </Suspense>
      </section>
      <StickyCartBar />
    </>
  );
}
