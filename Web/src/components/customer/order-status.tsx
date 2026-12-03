import { Check, Circle, CircleX } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { paymentLabels } from "@/lib/ordering/employee-model";
import { cn } from "@/lib/utils";

const stages = [
  { status: "PENDING", label: "Chờ tiếp nhận" },
  { status: "ACCEPTED", label: "Đã tiếp nhận" },
  { status: "PREPARING", label: "Đang pha chế" },
  { status: "READY", label: "Chờ phục vụ" },
  { status: "SERVED", label: "Đã phục vụ" },
  { status: "COMPLETED", label: "Hoàn thành" },
] as const;

export function OrderStatus({ status, payment, children }: {
  status?: (typeof stages)[number]["status"] | "CANCELLED";
  payment?: keyof typeof paymentLabels;
  children?: ReactNode;
}) {
  const current = stages.findIndex((stage) => stage.status === status);

  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <Card className="h-fit gap-4 p-5 shadow-panel sm:p-6 md:order-2">
        <h2 className="text-sm font-semibold text-espresso">Trạng thái thanh toán</h2>
        <Badge variant="secondary" className="w-fit">{payment ? paymentLabels[payment] : "Chưa có giao dịch"}</Badge>
        {children}
      </Card>
      <Card className="gap-4 p-5 shadow-panel sm:p-6 md:order-1">
        <h2 className="text-sm font-semibold text-espresso">Tiến độ đơn hàng</h2>
        {status === "CANCELLED" ? (
          <p className="flex items-center gap-2 text-sm text-destructive"><CircleX aria-hidden="true" className="size-4" /> Đơn đã hủy</p>
        ) : (
          <ol className="divide-y divide-border">
            {stages.map((stage, index) => (
              <li key={stage.status} aria-current={index === current ? "step" : undefined}
                className={cn("flex items-center gap-3 py-3 text-sm text-muted-foreground", index === current && "font-semibold text-espresso")}>
                {index < current || status === "COMPLETED"
                  ? <Check aria-hidden="true" className="size-4 text-success" />
                  : <Circle aria-hidden="true" className="size-4 text-coffee" />}
                {stage.label}
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
}
