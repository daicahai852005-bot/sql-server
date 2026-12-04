import { Suspense } from "react";
import { PaymentView } from "@/components/customer/payment-view";
import { payOsEnabled } from "@/lib/sqlserver/payos-client";

type PaymentPageProps = { searchParams: Promise<{ id?: string | string[]; view?: string | string[] }> };

async function PaymentContent({ searchParams }: PaymentPageProps) {
  const { id, view } = await searchParams;
  return <PaymentView orderId={typeof id === "string" ? id : undefined} receiptsOnly={view === "receipts"} payOs={payOsEnabled()} />;
}

export default function PaymentPage(props: PaymentPageProps) {
  return <Suspense fallback={<p role="status" className="content-width py-8">Đang tải thông tin thanh toán…</p>}><PaymentContent {...props} /></Suspense>;
}
