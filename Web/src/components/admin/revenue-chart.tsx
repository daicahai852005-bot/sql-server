"use client";

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatVnd } from "@/lib/utils";

export type RevenuePoint = { period: string; recognizedRevenue: number };

export function RevenueChart({ data }: { data: RevenuePoint[] }) {
  return (
    <div className="h-60 min-w-0" aria-label="Doanh thu ghi nhận theo kỳ">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <AreaChart data={data} accessibilityLayer margin={{ top: 12, bottom: 4, left: 0, right: 12 }}>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="period" tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
          <YAxis width={88} tickFormatter={formatVnd} tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
          <Tooltip formatter={(value) => typeof value === "number" ? formatVnd(value) : value} />
          <Area type="linear" dataKey="recognizedRevenue" name="Doanh thu ghi nhận" stroke="var(--terracotta)" fill="var(--accent)" strokeWidth={2} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
