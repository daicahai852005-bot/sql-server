import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

export function QuantityControl({ label, value, onChange, min = 1, max, disabled }: {
  label: string; value: number; onChange: (quantity: number) => void; min?: number; max: number; disabled?: boolean;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex items-center gap-1 rounded-md border border-border bg-card p-0.5">
      <Button type="button" size="icon" variant="ghost" className="size-11" aria-label={`Giảm ${label.toLocaleLowerCase("vi")}`} disabled={disabled || value <= min} onClick={() => onChange(value - 1)}>
        <Minus aria-hidden="true" />
      </Button>
      <output aria-live="polite" className="min-w-5 text-center text-sm font-semibold tabular-nums">{value}</output>
      <Button type="button" size="icon" variant="ghost" className="size-11" aria-label={`Tăng ${label.toLocaleLowerCase("vi")}`} disabled={disabled || value >= max} onClick={() => onChange(value + 1)}>
        <Plus aria-hidden="true" />
      </Button>
    </div>
  );
}
