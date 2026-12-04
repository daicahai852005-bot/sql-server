import { cookies } from "next/headers";
import { Suspense } from "react";
import { PaymentView } from "@/components/customer/payment-view";
import { customerCookie, hashTableToken, isTableToken } from "@/lib/catalog/public";
import { isUuid } from "@/lib/ordering/model";
import { sqlServerMode } from "@/lib/sqlserver/db";
import { payOsEnabled } from "@/lib/sqlserver/payos-client";
import { resolvePayOsReturnOrder } from "@/lib/sqlserver/payos-intent";

type QueryValue = string | string[] | undefined;
type PaymentPageProps = { searchParams: Promise<{ id?: QueryValue; orderId?: QueryValue; orderCode?: QueryValue; view?: QueryValue }> };

async function PaymentContent({ searchParams }: PaymentPageProps) {
  const { id, orderId, orderCode, view } = await searchParams;
  const ids = Array.isArray(id) ? id : id ? [id] : [];
  const legacyOrderIds = ids.filter(isUuid);
  let selected: string | null | undefined = isUuid(orderId) ? orderId
    : legacyOrderIds.length === 1 ? legacyOrderIds[0] : undefined;

  // Links issued before orderId was introduced may return only the payOS link id.
  const paymentLinks = ids.filter((value) => /^[a-f0-9]{32}$/i.test(value));
  if (!selected && sqlServerMode && paymentLinks.length > 0) {
    selected = null;
    if (paymentLinks.length === 1 && typeof orderCode === "string" && /^[1-9][0-9]{0,15}$/.test(orderCode)) {
      const token = (await cookies()).get(customerCookie)?.value;
      if (isTableToken(token)) selected = await resolvePayOsReturnOrder(hashTableToken(token), orderCode, paymentLinks[0]);
    }
  }

  return <PaymentView orderId={selected} receiptsOnly={view === "receipts"} payOs={payOsEnabled()} />;
}

export default function PaymentPage(props: PaymentPageProps) {
  return <Suspense fallback={<p role="status" className="content-width py-8">Đang tải thông tin thanh toán…</p>}><PaymentContent {...props} /></Suspense>;
}
