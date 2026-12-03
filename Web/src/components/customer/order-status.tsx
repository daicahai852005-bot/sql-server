import { Check, Circle, CircleX } from "lucide-react";
import { Card } from "@/components/ui/card";
import type { CustomerOrder } from "@/lib/ordering/model";
import { cn } from "@/lib/utils";

const stages = [
  { status: "PENDING", label: "Chờ tiếp nhận" },
  { status: "PREPARING", label: "Đang pha chế" },
  { status: "SERVED", label: "Đã phục vụ" },
] as const;

export function OrderStatus({ status }: { status?: CustomerOrder["status"] }) {
  const displayed = status === "ACCEPTED" ? "PENDING" : status === "READY" ? "PREPARING" : status;
  const current = stages.findIndex((stage) => stage.status === displayed);

  return (
    <Card className="gap-4 p-5 shadow-panel sm:p-6">
      <h2 className="font-semibold text-espresso">Tiến độ đơn hàng</h2>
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
      {status === "COMPLETED" && <p className="text-sm font-medium text-success">Đơn đã hoàn thành</p>}
    </Card>
  );
}
