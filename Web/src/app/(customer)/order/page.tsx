import { Suspense } from "react";
import { OrderView } from "@/components/customer/order-view";

type OrderPageProps = { searchParams: Promise<{ id?: string | string[] }> };

async function OrderContent({ searchParams }: OrderPageProps) {
  const { id } = await searchParams;
  return <OrderView orderId={typeof id === "string" ? id : undefined} />;
}

export default function OrderPage(props: OrderPageProps) {
  return <Suspense fallback={<p role="status" className="content-width py-8">Đang tải đơn…</p>}><OrderContent {...props} /></Suspense>;
}
