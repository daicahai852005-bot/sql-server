"use client";

import { useRouter } from "next/navigation";
import { cloneElement, useId, useRef, useState, type FormEvent, type ReactElement, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import {
  baseUnits, inventoryNumber, purchaseUnits, unitLabels,
  type Ingredient, type IngredientChoice, type InventoryAction, type Purchase, type Recipe, type Supplier, type SupplierChoice,
} from "@/lib/inventory/model";
import { fetchOrderJson, newOperationKey } from "@/lib/ordering/http";
import { isUuid } from "@/lib/ordering/model";

const selectClass = "h-9 w-full rounded-md border border-input bg-background px-2 text-base focus-visible:outline-ring";

function Field({ label, children }: { label: string; children: ReactElement<{ id?: string }> }) {
  const id = useId();
  return <div className="grid min-w-0 gap-1.5 text-sm font-medium">
    <label htmlFor={id}>{label}</label>{cloneElement(children, { id })}
  </div>;
}

function value(form: FormData, key: string) {
  return String(form.get(key) ?? "").trim();
}

function decimal(form: FormData, key: string) {
  return value(form, key).replace(",", ".");
}

function DecimalInput({ name, initial, scale = 6, label }: { name: string; initial?: string; scale?: number; label: string }) {
  return <Field label={label}>
    <Input name={name} inputMode="decimal" pattern={`[0-9]{1,12}([.,][0-9]{1,${scale}})?`}
      defaultValue={initial?.replace(/(\.\d*?[1-9])0+$|\.0+$/, "$1")} required />
  </Field>;
}

type Transaction = { action: InventoryAction; row: Record<string, unknown> };

function InventoryDialog({ trigger, title, description, action, read, children, submitLabel, submitVariant, done, after }: {
  trigger: ReactNode; title: string; description: string; action: InventoryAction;
  read: (form: FormData) => Record<string, unknown>; children: ReactNode; submitLabel: string;
  submitVariant?: "default" | "destructive"; done: string; after?: (id: string) => string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef<Transaction | null>(null);
  const running = useRef(false);

  async function send() {
    const request = pending.current;
    if (!request || running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    try {
      const { response, body } = await fetchOrderJson<{ id: string }>("/api/admin/inventory", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(request),
      }, 12_000);
      if (response.status >= 500 || (response.ok && !isUuid(body.data?.id))) throw new Error("Unknown inventory result");
      pending.current = null;
      setUncertain(false);
      if (!response.ok || !body.data) {
        setError(body.error?.message ?? "Không thể lưu thao tác kho.");
        return;
      }
      setOpen(false);
      toast.success(done);
      if (after) router.push(after(body.data.id));
      router.refresh();
    } catch {
      setUncertain(true);
      setError("Chưa nhận được kết quả. Thử lại để gửi cùng yêu cầu.");
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    pending.current = { action, row: read(new FormData(event.currentTarget)) };
    void send();
  }

  return <Dialog open={open} onOpenChange={(next) => {
    if (running.current || uncertain) return;
    setOpen(next);
    setError("");
  }}>
    <DialogTrigger asChild>{trigger}</DialogTrigger>
    <DialogContent className="max-h-[calc(100dvh-1.5rem)] overflow-y-auto sm:max-w-2xl"
      onEscapeKeyDown={(event) => { if (running.current || uncertain) event.preventDefault(); }}>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="grid gap-4">
        <fieldset disabled={busy || uncertain} className="min-w-0 space-y-4">{children}</fieldset>
        {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
        <div className="flex flex-wrap items-center gap-2 border-t pt-4">
          {uncertain ? <Button type="button" disabled={busy} onClick={() => void send()}>
            {busy ? "Đang kiểm tra…" : "Thử lại yêu cầu này"}
          </Button> : <Button type="submit" variant={submitVariant} disabled={busy}>{busy ? "Đang lưu…" : submitLabel}</Button>}
          <Button type="button" variant="outline" disabled={busy || uncertain} onClick={() => setOpen(false)}>Quay lại</Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>;
}

export function ReferenceEditor({ kind, row }: { kind: "supplier" | "ingredient"; row?: Supplier | Ingredient }) {
  const item = kind === "ingredient" ? row as Ingredient | undefined : undefined;
  const supplier = kind === "supplier" ? row as Supplier | undefined : undefined;
  const name = kind === "supplier" ? "nhà cung cấp" : "nguyên liệu";
  return <InventoryDialog trigger={<Button variant={row ? "outline" : "default"} size={row ? "sm" : "default"}
    aria-label={row ? `Sửa ${row.name}` : undefined}>{row ? "Sửa" : `Thêm ${name}`}</Button>}
    title={row ? `Cập nhật ${name}` : `Thêm ${name}`}
    description={kind === "supplier" ? "Thông tin dùng khi lập phiếu nhập." : "Tồn kho được cập nhật qua phiếu nhập, xuất và kiểm kê."}
    action={kind} done={`Đã lưu ${name}`} submitLabel="Lưu thông tin"
    read={(form) => ({
      id: row?.id ?? null, code: value(form, "code"), name: value(form, "name"), active: form.has("active"),
      ...(kind === "supplier" ? { phone: value(form, "phone"), address: value(form, "address") } : {
        unit: item?.unit ?? value(form, "unit"), reorderLevel: decimal(form, "reorderLevel"),
      }),
    })}>
    <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
      <Field label="Mã"><Input name="code" maxLength={32} pattern="[A-Za-z0-9][A-Za-z0-9_\-]{0,31}" defaultValue={row?.code} readOnly={!!row} required /></Field>
      <Field label="Tên"><Input name="name" maxLength={100} defaultValue={row?.name} required /></Field>
    </div>
    {kind === "supplier" ? <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Số điện thoại"><Input name="phone" type="tel" maxLength={40} defaultValue={supplier?.phone ?? ""} /></Field>
      <Field label="Địa chỉ"><Input name="address" maxLength={250} defaultValue={supplier?.address ?? ""} /></Field>
    </div> : <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Đơn vị cơ sở"><select className={selectClass} name="unit" defaultValue={item?.unit ?? "g"} disabled={!!item}>
        {baseUnits.map((unit) => <option key={unit} value={unit}>{unitLabels[unit]}</option>)}
      </select></Field>
      <DecimalInput label="Ngưỡng cảnh báo khả dụng" name="reorderLevel" initial={item?.reorderLevel ?? "0"} />
    </div>}
    <label className="flex items-center gap-2 text-sm"><input name="active" type="checkbox" defaultChecked={row?.active ?? true} /> Đang hoạt động</label>
  </InventoryDialog>;
}

type EditableLine = { ingredientId: string; quantity: string; unitPrice?: string };

function InventoryLine({ index, line, ingredients, purchase, remove }: {
  index: number; line: EditableLine; ingredients: IngredientChoice[]; purchase: boolean; remove?: () => void;
}) {
  const [id, setId] = useState(line.ingredientId);
  const ingredient = ingredients.find((item) => item.id === id);
  const [chosenUnit, setChosenUnit] = useState<"" | "kg" | "l">("");
  const unit = chosenUnit || ingredient?.unit;
  return <div className="grid items-end gap-2 rounded-lg border bg-background p-3 sm:grid-cols-2">
    <Field label={`Nguyên liệu dòng ${index}`}>
      <select name="ingredientId" value={id} className={selectClass} required onChange={(event) => {
        setId(event.target.value);
        setChosenUnit("");
      }}>
        <option value="">Chọn nguyên liệu</option>
        {ingredients.filter((item) => item.active || item.id === id).map((item) => <option key={item.id} value={item.id}
          disabled={!item.active}>{item.name} · {unitLabels[item.unit]}{item.active ? "" : " · Ngừng dùng"}</option>)}
      </select>
    </Field>
    <DecimalInput label={`Số lượng dòng ${index}${unit ? " (" + unitLabels[unit] + ")" : ""}`} name="quantity" initial={line.quantity} />
    {purchase && <>
      <Field label={`Đơn vị nhập dòng ${index}`}><select name="unit" className={selectClass} value={unit ?? ""} required
        onChange={(event) => { const next = event.target.value; setChosenUnit(next === "kg" || next === "l" ? next : ""); }}>
        {ingredient ? purchaseUnits(ingredient.unit).map((option) => <option key={option} value={option}>{unitLabels[option]}</option>)
          : <option value="">Chọn nguyên liệu trước</option>}
      </select></Field>
      <DecimalInput label={`Đơn giá VND dòng ${index}`} name="unitPrice" initial={line.unitPrice}
        scale={unit === "kg" || unit === "l" ? 5 : 8} />
    </>}
    {remove && <div className="sm:col-span-2"><Button type="button" size="sm" variant="ghost" onClick={remove}>Bỏ dòng {index}</Button></div>}
  </div>;
}

function InventoryLines({ ingredients, initial, purchase = false }: {
  ingredients: IngredientChoice[]; initial: EditableLine[]; purchase?: boolean;
}) {
  const blank: EditableLine = { ingredientId: "", quantity: "" };
  const [lines, setLines] = useState(() => (initial.length ? initial : [blank]).map((line, key) => ({ line, key })));
  const nextKey = useRef(lines.length);
  return <div className="grid gap-3">
    {lines.map(({ line, key }, index) => <InventoryLine key={key} line={line} index={index + 1} purchase={purchase} ingredients={ingredients}
      remove={lines.length > 1 ? () => setLines((current) => current.filter((entry) => entry.key !== key)) : undefined} />)}
    <div><Button type="button" variant="outline" size="sm" disabled={lines.length >= 50}
      onClick={() => { const key = nextKey.current++; setLines((current) => [...current, { line: blank, key }]); }}>Thêm dòng nguyên liệu</Button></div>
  </div>;
}

function readLines(form: FormData, purchase = false) {
  const quantities = form.getAll("quantity");
  const units = form.getAll("unit");
  const prices = form.getAll("unitPrice");
  return form.getAll("ingredientId").map((id, index) => ({
    ingredientId: String(id), quantity: String(quantities[index] ?? "").replace(",", "."),
    ...(purchase ? { unit: String(units[index] ?? ""), unitPrice: String(prices[index] ?? "").replace(",", ".") } : {}),
  }));
}

export function RecipeEditor({ recipe, ingredients }: { recipe: Recipe; ingredients: IngredientChoice[] }) {
  return <InventoryDialog trigger={<Button size="sm" variant="outline">{recipe.items.length ? "Sửa định lượng" : "Thêm định lượng"}</Button>}
    title={recipe.name + (recipe.variant ? ` · ${recipe.variant}` : "")}
    description={recipe.kind === "product" ? "Định lượng tính cho một ly. Mức đường và đá hiện có được điều chỉnh theo tỷ lệ."
      : "Định lượng tính cho một phần topping."}
    action="recipe" submitLabel="Lưu định lượng" done="Đã lưu định lượng"
    read={(form) => ({ id: recipe.id, kind: recipe.kind, variantId: recipe.variantId, expected: recipe.expected, items: readLines(form) })}>
    <InventoryLines initial={recipe.items} ingredients={ingredients} />
  </InventoryDialog>;
}

export function PurchaseEditor({ receipt, suppliers, ingredients }: {
  receipt?: Purchase; suppliers: SupplierChoice[]; ingredients: IngredientChoice[];
}) {
  return <InventoryDialog trigger={<Button variant={receipt ? "outline" : "default"}>{receipt ? "Sửa phiếu nháp" : "Tạo phiếu nhập"}</Button>}
    title={receipt ? "Sửa phiếu nhập nháp" : "Tạo phiếu nhập nháp"}
    description="Đơn giá tính theo đơn vị nhập. Hệ thống quy đổi kg và lít về g và ml khi lưu."
    action="savePurchase" submitLabel="Lưu phiếu nháp" done="Đã lưu phiếu nháp"
    after={receipt ? undefined : (id) => `/admin/purchases?id=${id}`}
    read={(form) => ({ id: receipt?.id ?? newOperationKey(), revision: receipt?.revision ?? 0,
      supplierId: value(form, "supplierId"), items: readLines(form, true) })}>
    <Field label="Nhà cung cấp"><select name="supplierId" className={selectClass} required defaultValue={receipt?.supplierId ?? ""}>
      <option value="">Chọn nhà cung cấp</option>
      {suppliers.filter((supplier) => supplier.active || supplier.id === receipt?.supplierId).map((supplier) =>
        <option key={supplier.id} value={supplier.id} disabled={!supplier.active}>{supplier.name}</option>
      )}
    </select></Field>
    <InventoryLines initial={receipt?.items ?? []} ingredients={ingredients} purchase />
  </InventoryDialog>;
}

export function FinishPurchase({ receipt, posting }: { receipt: Purchase; posting: boolean }) {
  return <InventoryDialog trigger={<Button variant={posting ? "default" : "outline"}>{posting ? "Ghi sổ nhập kho" : "Hủy phiếu nháp"}</Button>}
    title={posting ? "Xác nhận ghi sổ nhập kho" : "Xác nhận hủy phiếu nháp"}
    description={posting ? `Nhập kho theo ${receipt.code} với tổng ${inventoryNumber(receipt.total)} ₫. Thanh toán nhà cung cấp là nghiệp vụ riêng.`
      : `Phiếu ${receipt.code} sẽ được lưu với trạng thái đã hủy nháp.`}
    action={posting ? "postPurchase" : "cancelPurchase"} submitLabel={posting ? "Xác nhận nhập kho" : "Xác nhận hủy phiếu"}
    submitVariant={posting ? "default" : "destructive"} done={posting ? "Đã ghi sổ nhập kho" : "Đã hủy phiếu nháp"}
    read={() => ({ id: receipt.id, revision: receipt.revision })}>{null}</InventoryDialog>;
}

export function AdjustmentEditor({ ingredient, correctionId }: { ingredient: Ingredient; correctionId?: string }) {
  return <InventoryDialog trigger={<Button size="sm" variant="outline"
    aria-label={`Kiểm kê ${ingredient.name}`}>{correctionId ? "Ghi điều chỉnh có liên kết" : "Kiểm kê"}</Button>}
    title={`Kiểm kê ${ingredient.name}`}
    description={`Tồn hiện tại ${inventoryNumber(ingredient.onHand)} ${unitLabels[ingredient.unit]}, đang giữ ${inventoryNumber(ingredient.reserved)}. Nhập số lượng thực đếm.`}
    action="adjust" submitLabel="Ghi điều chỉnh" done="Đã ghi điều chỉnh kho"
    read={(form) => ({ id: ingredient.id, key: newOperationKey(), expected: ingredient.onHand,
      counted: decimal(form, "counted"), reason: value(form, "reason"), correctionId: correctionId ?? null })}>
    <DecimalInput name="counted" label={`Lượng thực đếm (${unitLabels[ingredient.unit]})`} />
    <Field label="Lý do">
      <textarea name="reason" rows={2} maxLength={250} required className="rounded-md border border-input bg-background p-2" />
    </Field>
    {correctionId && <p className="break-all text-xs text-muted-foreground">Tham chiếu điều chỉnh {correctionId}</p>}
  </InventoryDialog>;
}
