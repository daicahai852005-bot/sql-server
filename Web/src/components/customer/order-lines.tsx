import { menuPrice } from "@/lib/catalog/presentation";
import { choiceLabels, type LineSummary } from "@/lib/ordering/model";

export function LineDescription({ line }: { line: LineSummary }) {
  const options = [
    line.variant,
    line.sugar && line.sugar !== "DEFAULT"
      ? (line.sugar.startsWith("PCT_") ? `Đường thêm ${choiceLabels.sugar[line.sugar]}` : choiceLabels.sugar[line.sugar]) : null,
    line.ice && line.ice !== "DEFAULT" ? choiceLabels.ice[line.ice] : null,
  ].filter(Boolean);
  return (
    <div className="min-w-0 space-y-1">
      <p className="font-semibold text-espresso wrap-break-word">{line.name}</p>
      {options.length > 0 && <p className="text-sm text-muted-foreground">{options.join(" · ")}</p>}
      {line.toppings.map((topping, index) => <p key={index} className="text-sm text-muted-foreground wrap-break-word">
        + {topping.quantity} × {topping.name} · {menuPrice(topping.price)} / phần
      </p>)}
      {line.note && <p className="text-sm text-muted-foreground wrap-break-word">Ghi chú · {line.note}</p>}
    </div>
  );
}

export function OrderLines({ lines, showUnitPrice = false }: { lines: LineSummary[]; showUnitPrice?: boolean }) {
  return <ul className="divide-y divide-border">
    {lines.map((line, index) => <li key={index} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-3">
      <LineDescription line={line} />
      <div className="text-right">
        <p className="font-semibold text-espresso tabular-nums">{menuPrice(line.lineTotal)}</p>
        <p className="text-sm text-muted-foreground">SL {line.quantity}</p>
        {showUnitPrice && <p className="text-xs text-muted-foreground">{menuPrice(line.unitPrice)} / ly trước topping</p>}
      </div>
    </li>)}
  </ul>;
}
