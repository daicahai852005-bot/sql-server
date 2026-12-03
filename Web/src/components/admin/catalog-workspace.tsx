"use client";

import { Pencil, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { saveMenu } from "@/app/admin/catalog-actions";
import { localMenuImages, menuPrice, normalizeSearch } from "@/lib/catalog/presentation";
import type { AdminCatalog, AdminProduct, AdminVariant, MenuEntry, MenuKind } from "@/lib/catalog/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { SearchField } from "@/components/ui/search-field";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/components/ui/toaster";
import { Field, Pager, selectClass, StatusBadge, StatusField } from "./catalog-controls";

type EditorRow = MenuEntry & Partial<Omit<AdminProduct & AdminVariant, keyof MenuEntry>>;
type DisplayMode = Exclude<MenuKind, "variant">;
const labels: Record<MenuKind, string> = { category: "danh mục", product: "đồ uống", variant: "kích cỡ", topping: "topping" };
const titles: Record<DisplayMode, string> = { category: "Danh mục", product: "Đồ uống", topping: "Topping" };
const pageSize = 12;

function Editor({ catalog, kind, row, parentId, close }: {
  catalog: AdminCatalog; kind: MenuKind; row?: EditorRow; parentId?: string; close: () => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const label = labels[kind];
  const existingImage = row?.image?.startsWith("menu-images/") ? row.image : "";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (row?.active && form.get("active") === "false" && !form.has("confirmDeactivate")) {
      setError("Xác nhận việc ngừng hoạt động trước khi lưu.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await saveMenu(kind, row?.id ?? null, form);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      toast.success("Đã lưu thay đổi");
      close();
      router.refresh();
    } catch {
      setError("Không gửi được thay đổi. Kiểm tra kết nối rồi thử lại.");
    } finally {
      setBusy(false);
    }
  }

  return <Dialog open onOpenChange={(open) => { if (!open && !busy) close(); }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle>{row ? "Sửa" : "Thêm"} {label}</DialogTitle>
        <DialogDescription>{kind === "product" ? "Thông tin hiển thị và tùy chọn của đồ uống." : "Nhập thông tin và trạng thái hiển thị."}</DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="grid gap-4">
        <Field label="Tên"><Input name="name" defaultValue={row?.name} maxLength={100} required className="h-11" /></Field>
        {kind !== "category" && <Field label={kind === "variant" ? "Phụ thu (₫)" : "Giá (₫)"}>
          <Input name="price" inputMode="numeric" defaultValue={row?.price ?? "0"} required maxLength={19} className="h-11" />
        </Field>}
        {kind === "variant" && <input type="hidden" name="productId" value={parentId} />}
        {kind === "product" && <>
          <Field label="Danh mục"><select name="categoryId" className={selectClass} defaultValue={row?.categoryId ?? ""} required>
            <option value="" disabled>Chọn danh mục</option>
            {catalog.categories.map((category) => <option key={category.id} value={category.id}>{category.name}{!category.active && " · Đã ngừng"}</option>)}
          </select></Field>
          <Field label="Mô tả"><textarea name="description" rows={2} maxLength={500} defaultValue={row?.description ?? ""} className="rounded-md border border-input px-3 py-2" /></Field>
          <Field label="Tình trạng phục vụ"><select name="available" className={selectClass} defaultValue={String(row?.available ?? true)}>
            <option value="true">Cho phép phục vụ</option><option value="false">Tạm hết</option>
          </select></Field>
          <Field label="Chọn ảnh"><select name="image" className={selectClass} defaultValue={existingImage || row?.image || ""}>
            <option value="">Không dùng ảnh</option>
            {existingImage && <option value={existingImage}>Giữ ảnh đã tải lên</option>}
            {localMenuImages.map(({ image, name }) => <option key={image} value={image}>{name}</option>)}
          </select></Field>
          <Field label="Tải ảnh JPEG, PNG hoặc WebP (tối đa 750 KiB)">
            <Input name="file" type="file" accept="image/jpeg,image/png,image/webp" className="h-11" />
          </Field>
          {catalog.toppings.length > 0 && <fieldset className="grid gap-2 rounded-md border p-3">
            <legend className="px-1 text-sm font-medium">Topping dùng kèm</legend>
            {catalog.toppings.map((topping) => <label key={topping.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="toppingIds" value={topping.id} defaultChecked={row?.toppingIds?.includes(topping.id)} />
              {topping.name}{!topping.active && " · Đã ngừng"}
            </label>)}
          </fieldset>}
        </>}
        <StatusField active={row?.active ?? true} editing={!!row} />
        {error && <ErrorState title={error} />}
        <DialogFooter><Button type="submit" disabled={busy}>{busy ? "Đang lưu…" : "Lưu thay đổi"}</Button></DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}

export function CatalogWorkspace({ catalog, mode }: { catalog: AdminCatalog; mode: DisplayMode }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState("all");
  const [category, setCategory] = useState("all");
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState<{ kind: MenuKind; row?: EditorRow; parentId?: string }>();
  const [sizes, setSizes] = useState<string>();
  const entries: EditorRow[] = mode === "category" ? catalog.categories : mode === "product" ? catalog.products : catalog.toppings;
  const filtered = entries.filter((row) => normalizeSearch(row.name).includes(normalizeSearch(query))
    && (active === "all" || String(row.active) === active)
    && (category === "all" || row.categoryId === category));
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pages);
  const viewedProduct = catalog.products.find((product) => product.id === sizes);
  const variants = catalog.variants.filter((variant) => variant.productId === sizes);

  return <div className="space-y-5">
    <PageHeader title={titles[mode]} description={mode === "product" ? "Giá bán, ảnh, kích cỡ và topping của từng món." : "Tìm kiếm, chỉnh sửa và quản lý trạng thái."}
      action={<Button onClick={() => setEditor({ kind: mode })}><Plus aria-hidden="true" /> Thêm {labels[mode]}</Button>} />
    <Card className="gap-0 py-0">
      <div className="grid gap-3 border-b p-4 sm:grid-cols-[minmax(12rem,1fr)_minmax(9rem,auto)] lg:flex">
        <SearchField label={`Tìm ${labels[mode]}`} placeholder="Tìm theo tên" value={query} className="lg:flex-1"
          onChange={(event) => { setQuery(event.target.value); setPage(1); }} />
        <select aria-label="Lọc trạng thái" className={selectClass + " lg:w-44"} value={active} onChange={(event) => { setActive(event.target.value); setPage(1); }}>
          <option value="all">Mọi trạng thái</option><option value="true">Hoạt động</option><option value="false">Đã ngừng</option>
        </select>
        {mode === "product" && <select aria-label="Lọc danh mục" className={selectClass + " lg:w-44"} value={category} onChange={(event) => { setCategory(event.target.value); setPage(1); }}>
          <option value="all">Mọi danh mục</option>
          {catalog.categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>}
      </div>
      {filtered.length === 0 ? <EmptyState title="Không tìm thấy bản ghi" /> : <Table aria-label={titles[mode]}>
        <TableHeader><TableRow><TableHead>Tên</TableHead>
          {mode === "product" && <TableHead>Danh mục</TableHead>}
          {mode !== "category" && <TableHead className="text-right">Giá</TableHead>}
          <TableHead>Trạng thái</TableHead><TableHead className="text-right">Thao tác</TableHead>
        </TableRow></TableHeader>
        <TableBody>
          {filtered.slice((current - 1) * pageSize, current * pageSize).map((row) => <TableRow key={row.id}>
            <TableCell className="max-w-56 font-medium whitespace-normal wrap-break-word">{row.name}</TableCell>
            {mode === "product" && <TableCell>{catalog.categories.find((item) => item.id === row.categoryId)?.name ?? "—"}</TableCell>}
            {row.price !== undefined && <TableCell className="text-right tabular-nums">{menuPrice(row.price)}</TableCell>}
            <TableCell><StatusBadge active={row.active} />{row.active && row.available === false && <div className="mt-1 text-xs text-warning">Tạm hết</div>}</TableCell>
            <TableCell className="text-right">
              {mode === "product" && <Button variant="ghost" size="sm" aria-label={`Kích cỡ ${row.name}`} onClick={() => setSizes(row.id)}>Kích cỡ</Button>}
              <Button variant="ghost" size="sm" aria-label={`Sửa ${row.name}`} onClick={() => setEditor({ kind: mode, row })}><Pencil aria-hidden="true" /> Sửa</Button>
            </TableCell>
          </TableRow>)}
        </TableBody>
      </Table>}
      <Pager page={current} pages={pages} move={setPage} />
    </Card>
    {viewedProduct && !editor && <Dialog open onOpenChange={(open) => { if (!open) setSizes(undefined); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>Kích cỡ · {viewedProduct.name}</DialogTitle><DialogDescription>Quản lý phụ thu và trạng thái từng kích cỡ.</DialogDescription></DialogHeader>
        {variants.length === 0 && <EmptyState title="Chưa có kích cỡ" />}
        {variants.map((variant) => <div key={variant.id} className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
          <span className="text-sm">{variant.name} · {menuPrice(variant.price)}</span><StatusBadge active={variant.active} />
          <Button variant="ghost" size="sm" aria-label={`Sửa kích cỡ ${variant.name}`} onClick={() => setEditor({ kind: "variant", row: variant, parentId: sizes })}>Sửa</Button>
        </div>)}
        <Button onClick={() => setEditor({ kind: "variant", parentId: sizes })}>Thêm kích cỡ</Button>
      </DialogContent>
    </Dialog>}
    {editor && <Editor key={editor.row?.id ?? editor.kind} {...editor} catalog={catalog} close={() => setEditor(undefined)} />}
  </div>;
}
