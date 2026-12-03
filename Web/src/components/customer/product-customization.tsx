"use client";

import { ChevronRight, SlidersHorizontal } from "lucide-react";
import { useId, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toaster";
import { menuPrice } from "@/lib/catalog/presentation";
import type { PublicOption, PublicProduct, RecipeChoices } from "@/lib/catalog/types";
import { choiceLabels, configurationKey, estimateLine, orderLimits, type CartLine, type OrderItemInput } from "@/lib/ordering/model";
import { useCart } from "./cart-provider";
import { ProductImage } from "./customer-parts";
import { QuantityControl } from "./quantity-control";
import { SessionUnavailable } from "./session-unavailable";

const optionStyle = "relative flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-input px-2 py-2 text-center text-sm font-medium text-espresso has-checked:border-coffee has-checked:bg-secondary has-focus-visible:ring-2 has-focus-visible:ring-ring has-disabled:cursor-default has-disabled:text-muted-foreground";

function ChoiceGroup<K extends string>({ title, value, labels, options, onChange }: {
  title: string; value: K; labels: Record<K, string>; options: K[]; onChange: (choice: K) => void;
}) {
  const name = useId();
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold text-espresso">{title}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((choice) => (
          <label key={choice} className={optionStyle}>
            <input type="radio" className="absolute inset-0 size-full opacity-0" name={name} checked={value === choice} onChange={() => onChange(choice)} />
            <span>{labels[choice]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function recipeSelections(recipe: RecipeChoices | undefined, previous?: OrderItemInput) {
  const sugar = previous?.sugar;
  const ice = previous?.ice;
  return {
    sugar: sugar && recipe?.sugar.includes(sugar) ? sugar : recipe?.sugar.includes("PCT_100") ? "PCT_100" : "DEFAULT",
    ice: ice && recipe?.ice.includes(ice) ? ice : recipe?.ice.includes("REGULAR") ? "REGULAR" : "DEFAULT",
  } as const;
}

function initialItem(product: PublicProduct, edit?: CartLine): OrderItemInput {
  const selected = edit?.item.variantId;
  const variantId = selected !== undefined && product.recipes?.some((entry) => entry.variantId === selected) ? selected
    : product.variants.find((option) => option.name === "S" && option.available)?.id
      ?? (product.recipes?.some((entry) => entry.variantId === null)
        ? null : product.variants.find((option) => option.available)?.id ?? null);
  const recipe = product.recipes?.find((entry) => entry.variantId === variantId);
  const previous = edit?.item;
  // An existing cart may still use the recipe default for an explicitly configured size.
  const choices = recipeSelections(recipe, previous);
  return {
    productId: product.id, variantId, quantity: previous?.quantity ?? 1,
    sugar: previous?.sugar === "DEFAULT" && selected === variantId ? "DEFAULT" : choices.sugar,
    ice: previous?.ice === "DEFAULT" && selected === variantId ? "DEFAULT" : choices.ice,
    note: previous?.note ?? "",
    toppings: previous?.toppings.filter(({ id }) => product.toppings.some((topping) => topping.id === id && topping.available)) ?? [],
  };
}

function ProductForm({ product, edit, close }: { product: PublicProduct; edit?: CartLine; close: () => void }) {
  const [item, setItem] = useState(() => initialItem(product, edit));
  const [error, setError] = useState("");
  const cart = useCart();
  const group = useId();
  const noteId = useId();
  const recipe = product.recipes?.find(({ variantId }) => variantId === item.variantId);
  const hasBase = product.recipes?.some(({ variantId }) => variantId === null);
  const showBase = hasBase && product.variants.length > 0
    && (!product.variants.some(({ name, available }) => name === "S" && available) || edit?.item.variantId === null);
  const canOrder = !!cart.session && product.available && !!recipe;
  const summary = estimateLine(product, item);

  function changeVariant(variantId: string | null) {
    const next = product.recipes?.find((option) => option.variantId === variantId);
    setItem({ ...item, variantId, ...recipeSelections(next, item) });
  }

  function changeTopping(id: string, quantity: number) {
    const toppings = item.toppings.filter((topping) => topping.id !== id);
    setItem({ ...item, toppings: quantity ? [...toppings, { id, quantity }] : toppings });
  }

  function save() {
    if (!canOrder) return;
    const selection = { ...item, note: item.note.trim() };
    const saved = cart.save({ item: selection, summary: estimateLine(product, selection) },
      edit ? configurationKey(edit.item) : undefined);
    if (!saved) {
      setError("Giỏ hàng vượt giới hạn hoặc phiên bàn đã hết hạn. Hãy kiểm tra lại.");
      return;
    }
    toast.success(edit ? "Đã cập nhật món" : "Đã thêm vào giỏ");
    close();
  }

  const sizes: (Omit<PublicOption, "id"> & { id: string | null })[] = showBase
    ? [{ id: null, name: "Mặc định", price: "0", available: product.available }, ...product.variants]
    : product.variants;
  const sugarOptions = (Object.keys(choiceLabels.sugar) as OrderItemInput["sugar"][]).filter((choice) =>
    choice === "DEFAULT" ? item.sugar === choice || !recipe?.sugar.includes("PCT_100") : recipe?.sugar.includes(choice));
  const iceOptions = (Object.keys(choiceLabels.ice) as OrderItemInput["ice"][]).filter((choice) =>
    choice === "DEFAULT" ? item.ice === choice || !recipe?.ice.includes("REGULAR") : recipe?.ice.includes(choice));
  const showTotal = canOrder || sizes.some(({ available }) => available)
    || product.toppings.some(({ available }) => available) || sugarOptions.length > 1 || iceOptions.length > 1;

  return <>
    <DialogHeader className="flex-row items-center gap-3 border-b border-border p-4 pr-11 text-left sm:gap-4 sm:p-5 sm:pr-12">
      <ProductImage image={product.image} alt={product.name} eager className="aspect-square w-20 shrink-0 rounded-lg sm:w-24" sizes="96px" />
      <div className="min-w-0 space-y-1">
        <DialogTitle className="font-display text-xl text-espresso sm:text-2xl">{product.name}</DialogTitle>
        <DialogDescription className={product.description ? "text-xs leading-relaxed sm:text-sm" : "sr-only"}>
          {product.description || "Chi tiết món"}
        </DialogDescription>
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold text-coffee tabular-nums">{menuPrice(product.price)}</p>
          {!product.available && <Badge variant="secondary">Tạm hết</Badge>}
        </div>
      </div>
    </DialogHeader>
    <div className="min-h-0 space-y-5 overflow-y-auto overscroll-contain p-4 sm:p-5">
      {sizes.length > 0 && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold text-espresso">Kích cỡ</legend>
          <div className="grid grid-cols-3 gap-2">
            {sizes.map(({ id, name, price, available }) => (
              <label key={id ?? "base"} className={optionStyle + " flex-col"}>
                <input className="absolute inset-0 size-full opacity-0" type="radio" name={group} disabled={!available} checked={item.variantId === id}
                  onChange={() => changeVariant(id)} />
                <span className="font-semibold">{name}</span>
                <span className="text-xs text-muted-foreground">{available ? price === "0" ? "Giá gốc" : `+${menuPrice(price)}` : "Tạm hết"}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {!!recipe?.sugar.length && <ChoiceGroup title="Lượng đường thêm" value={item.sugar} labels={choiceLabels.sugar}
        options={sugarOptions} onChange={(sugar) => setItem({ ...item, sugar })} />}
      {!!recipe?.ice.length && <ChoiceGroup title="Lượng đá" value={item.ice} labels={choiceLabels.ice}
        options={iceOptions} onChange={(ice) => setItem({ ...item, ice })} />}
      {product.toppings.length > 0 && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold text-espresso">Topping</legend>
          {product.toppings.map(({ id, name, available, price }) => {
            const quantity = item.toppings.find((topping) => topping.id === id)?.quantity ?? 0;
            return <div key={id} className="flex flex-wrap items-center justify-between gap-x-2 rounded-lg border border-border px-3 has-checked:border-coffee has-checked:bg-secondary">
              <label className="flex min-h-11 flex-1 items-center gap-3 py-1.5 text-sm">
                <input type="checkbox" checked={quantity > 0} disabled={!available || (!quantity && item.toppings.length >= orderLimits.toppings)}
                  onChange={(event) => changeTopping(id, event.target.checked ? 1 : 0)} className="size-4 shrink-0 accent-coffee" />
                <span className="font-medium">{name} <span className="block text-xs text-muted-foreground">{available ? `+${menuPrice(price)} / phần` : "Tạm hết"}</span></span>
              </label>
              {quantity > 0 && <QuantityControl label={name} value={quantity} min={1} max={orderLimits.portions}
                onChange={(value) => changeTopping(id, value)} />}
            </div>;
          })}
        </fieldset>
      )}
      {canOrder && <div className="space-y-2">
        <label htmlFor={noteId} className="text-sm font-semibold text-espresso">Ghi chú</label>
        <textarea id={noteId} rows={2} maxLength={orderLimits.note} value={item.note}
          onChange={(event) => setItem({ ...item, note: event.target.value })}
          className="block w-full rounded-lg border border-input bg-background px-3 py-2 text-base sm:text-sm" />
      </div>}
      {cart.status === "unavailable" ? <SessionUnavailable /> : product.available && !canOrder && cart.status !== "loading" && (
        <p className="text-sm text-muted-foreground">{cart.session ? "Đặt món tạm thời chưa khả dụng." : "Quét mã QR tại bàn để đặt món."}</p>
      )}
    </div>
    <div className="grid gap-2 border-t border-border bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-5">
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {showTotal && <div className="flex flex-wrap items-center justify-between gap-2">
        {canOrder && <QuantityControl label="Số lượng" value={item.quantity} max={orderLimits.quantity}
          onChange={(quantity) => setItem({ ...item, quantity })} />}
        <p className="ml-auto text-right text-sm font-semibold text-espresso" aria-live="polite">
          Tổng <span className="ml-1 text-base text-coffee tabular-nums">{menuPrice(summary.lineTotal)}</span>
        </p>
      </div>}
      {canOrder ? <Button type="button" className="h-11 w-full" onClick={save}>
        {edit ? "Lưu thay đổi" : "Thêm vào giỏ"} · {menuPrice(summary.lineTotal)}
      </Button> : <DialogClose asChild><Button className="h-11 w-full">Xong</Button></DialogClose>}
    </div>
  </>;
}

export function ProductDetails({ product, edit }: { product: PublicProduct; edit?: CartLine }) {
  const [open, setOpen] = useState(false);
  const hasOptions = product.variants.length > 0 || product.toppings.length > 0;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className={edit ? "h-11" : "h-11 cursor-pointer px-2 text-xs after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring sm:px-3"}
          aria-label={`${edit ? "Sửa" : hasOptions ? "Tùy chỉnh" : "Xem chi tiết"} ${product.name}`}
        >
          {edit ? "Sửa món" : hasOptions ? <><SlidersHorizontal aria-hidden="true" /> Tùy chỉnh</> : <>Chi tiết <ChevronRight aria-hidden="true" /></>}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-1.5rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden bg-card p-0 sm:max-w-lg">
        {open && <ProductForm product={product} edit={edit} close={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}
