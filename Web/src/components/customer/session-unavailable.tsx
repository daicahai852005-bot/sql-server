"use client";

import { Button } from "@/components/ui/button";
import { useCart } from "./cart-provider";

export function SessionUnavailable() {
  const { retrySession } = useCart();
  return <div className="space-y-2">
    <p role="alert" className="text-sm">Chưa kết nối được dịch vụ đặt món. Vui lòng thử lại hoặc báo nhân viên.</p>
    <Button type="button" variant="outline" className="h-11" onClick={retrySession}>Thử lại kết nối</Button>
  </div>;
}
