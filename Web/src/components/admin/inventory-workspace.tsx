import Link from "next/link";
import type { ReactNode } from "react";
import { AlertTriangle, Boxes, ClipboardCheck, Package, PackagePlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { displayExpiry } from "@/lib/catalog/presentation";
import {
  inventoryEditors, inventoryNumber as number, movementLabels, purchaseStatusLabels, unitLabels,
  type InventoryData, type InventorySection,
} from "@/lib/inventory/model";
import type { EmployeeRole } from "@/lib/auth/employee";
import { AdjustmentEditor, FinishPurchase, PurchaseEditor, RecipeEditor, ReferenceEditor } from "./inventory-forms";

function StockTable({ columns, children, minWidth }: { columns: string[]; children: ReactNode; minWidth?: string }) {
  return <Card className="min-w-0 overflow-hidden rounded-xl py-1 shadow-panel">
    <Table className={minWidth ?? "min-w-[640px]"}>
      <TableHeader className="bg-muted/50"><TableRow>
        {columns.map((column, index) => <TableHead scope="col" key={`${column}-${index}`} className="px-4">{column}</TableHead>)}
      </TableRow></TableHeader>
      <TableBody className="[&_td]:px-4 [&_td]:py-3">{children}</TableBody>
    </Table>
  </Card>;
}

function Identity({ name, code }: { name: string; code: string }) {
  return <><p className="font-semibold">{name}</p><p className="mt-0.5 font-mono text-xs text-muted-foreground">{code}</p></>;
}

function Quantity({ value, unit }: { value: string; unit?: string }) {
  return <span className="tabular-nums">{number(value)}{unit && <span className="ml-1 text-xs text-muted-foreground">{unit}</span>}</span>;
}

function NoRows({ title }: { title: string }) {
  return <Card><EmptyState title={title} icon={Boxes} /></Card>;
}

function Pagination({ path, page, more, ingredient }: { path: string; page: number; more: boolean; ingredient?: string }) {
  const href = (index: number) => `${path}?page=${index}${ingredient ? "&ingredient=" + ingredient : ""}`;
  if (!more && page === 1) return null;
  return <nav aria-label="Phân trang kho" className="flex flex-wrap items-center gap-2">
    {page > 1 && <Button variant="outline" size="sm" asChild><Link href={href(page - 1)}>Trang trước</Link></Button>}
    <span className="px-2 text-sm text-muted-foreground">Trang {page}</span>
    {more && <Button variant="outline" size="sm" asChild><Link href={href(page + 1)}>Trang sau</Link></Button>}
  </nav>;
}

export function InventoryWorkspace({ section, title, data, role, id, page, ingredient, correction }: {
  section: InventorySection; title: string; data: InventoryData[InventorySection]; role: EmployeeRole;
  id?: string; page: number; ingredient?: string; correction?: string;
}) {
  const canEdit = inventoryEditors.includes(role);
  if (section === "suppliers") {
    const { rows } = data as InventoryData["suppliers"];
    return <div className="grid gap-5">
      <PageHeader title={title} description="Danh bạ dùng khi lập phiếu nhập."
        action={canEdit && <ReferenceEditor kind="supplier" />} />
      {rows.length === 0 ? <NoRows title="Chưa có nhà cung cấp" /> : <StockTable columns={["Nhà cung cấp", "Liên hệ", "Trạng thái", "Thao tác"]}>
        {rows.map((row) => <TableRow key={row.id}>
          <TableCell><Identity name={row.name} code={row.code} /></TableCell>
          <TableCell>
            <span>{row.phone || "—"}</span>
            {row.address && <p className="max-w-60 whitespace-normal text-xs text-muted-foreground">{row.address}</p>}
          </TableCell>
          <TableCell><Badge variant={row.active ? "secondary" : "outline"}>{row.active ? "Đang hoạt động" : "Ngừng dùng"}</Badge></TableCell>
          <TableCell>{canEdit && <ReferenceEditor kind="supplier" row={row} />}</TableCell>
        </TableRow>)}
      </StockTable>}
    </div>;
  }

  if (section === "ingredients") {
    const { rows } = data as InventoryData["ingredients"];
    const selected = rows.find((row) => row.id === ingredient);
    const low = rows.filter((row) => row.low);
    const shown = selected ? [selected] : rows;
    return <div className="grid gap-5">
      <PageHeader title={title} description="Tồn khả dụng là tồn thực tế trừ phần đang giữ cho đơn."
        action={canEdit && <ReferenceEditor kind="ingredient" />} />
      {selected ? <div><Button variant="outline" asChild><Link href="/admin/ingredients">Tất cả nguyên liệu</Link></Button></div>
        : <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex items-center gap-3 rounded-xl border bg-card px-4 py-3">
            <Package className="text-primary" aria-hidden /><p className="text-sm"><strong className="mr-2 text-lg">{rows.filter((row) => row.active).length}</strong> đang dùng</p>
          </div>
          <div className="flex items-center gap-3 rounded-xl border bg-card px-4 py-3">
            <AlertTriangle className={low.length ? "text-amber-600" : "text-muted-foreground"} aria-hidden />
            <p className="text-sm"><strong className="mr-2 text-lg">{low.length}</strong> chạm ngưỡng cảnh báo</p>
          </div>
        </div>}
      {shown.length === 0 ? <NoRows title="Chưa có nguyên liệu" /> : <StockTable minWidth="min-w-[910px]"
        columns={["Nguyên liệu", "Tồn thực tế", "Đang giữ", "Khả dụng", "Ngưỡng", "Giá bình quân", "Thao tác"]}>
        {shown.map((row) => <TableRow key={row.id}>
          <TableCell><Identity name={row.name} code={row.code} />{!row.active && <Badge variant="outline" className="mt-1">Ngừng dùng</Badge>}</TableCell>
          <TableCell><Quantity value={row.onHand} unit={unitLabels[row.unit]} /></TableCell>
          <TableCell><Quantity value={row.reserved} unit={unitLabels[row.unit]} /></TableCell>
          <TableCell><Quantity value={row.available} unit={unitLabels[row.unit]} />
            {row.low && <p className="mt-1 text-xs font-semibold text-amber-700 dark:text-amber-300">Tồn thấp</p>}
          </TableCell>
          <TableCell><Quantity value={row.reorderLevel} unit={unitLabels[row.unit]} /></TableCell>
          <TableCell><Quantity value={row.avgCost} unit={`₫/${unitLabels[row.unit]}`} /></TableCell>
          <TableCell><div className="flex gap-2">
            {canEdit && <><ReferenceEditor kind="ingredient" row={row} />
              <AdjustmentEditor ingredient={row} correctionId={selected ? correction : undefined} /></>}
            <Button size="sm" variant="ghost" asChild><Link href={`/admin/stock-movements?ingredient=${row.id}`}>Lịch sử</Link></Button>
          </div></TableCell>
        </TableRow>)}
      </StockTable>}
    </div>;
  }

  if (section === "recipes") {
    const { rows, ingredients } = data as InventoryData["recipes"];
    const choices = new Map(ingredients.map((item) => [item.id, item]));
    return <div className="grid gap-5">
      <PageHeader title={title} description="Định lượng trên một ly hoặc một phần topping, theo đơn vị cơ sở." />
      {rows.length === 0 ? <NoRows title="Chưa có món hoặc topping" /> : <StockTable columns={["Món hoặc topping", "Định lượng đang dùng", "Thao tác"]}>
        {rows.map((recipe) => <TableRow key={`${recipe.kind}-${recipe.id}-${recipe.variantId}`}>
          <TableCell><Identity name={recipe.name} code={recipe.kind === "topping" ? "Topping"
            : `${recipe.variant ?? "Cỡ mặc định"}${recipe.version ? ` · v${recipe.version}` : ""}`} /></TableCell>
          <TableCell className="whitespace-normal"><ul className="flex max-w-lg flex-wrap gap-1.5">
            {recipe.items.map((line) => {
              const item = choices.get(line.ingredientId);
              return <li key={line.ingredientId} className="rounded-md bg-muted px-2 py-1 text-xs">
                {item?.name} · <Quantity value={line.quantity} unit={item && unitLabels[item.unit]} />
              </li>;
            })}
            {recipe.items.length === 0 && <li className="text-muted-foreground">Chưa có định lượng</li>}
          </ul></TableCell>
          <TableCell><RecipeEditor key={recipe.expected} recipe={recipe} ingredients={ingredients} /></TableCell>
        </TableRow>)}
      </StockTable>}
    </div>;
  }

  if (section === "purchases") {
    const { rows, suppliers, ingredients, hasMore } = data as InventoryData["purchases"];
    const receipt = rows[0];
    if (id) {
      return <div className="grid gap-5">
        <div><Button variant="outline" asChild><Link href="/admin/purchases">Về danh sách phiếu</Link></Button></div>
        {!receipt ? <NoRows title="Không tìm thấy phiếu nhập" /> : <>
          <PageHeader title={receipt.code} className="break-all"
            description={receipt.supplier} action={<Badge variant={receipt.status === "POSTED" ? "default" : "secondary"}>{purchaseStatusLabels[receipt.status]}</Badge>} />
          <Card className="shadow-panel"><CardHeader>
            <CardTitle className="flex items-center gap-2"><PackagePlus className="size-5 text-primary" aria-hidden /> Tổng phiếu <Quantity value={receipt.total} unit="₫" /></CardTitle>
          </CardHeader><CardContent className="grid gap-3">
            {receipt.createdBy && <p className="text-sm">Người lập · {receipt.createdBy}</p>}
            {receipt.postedAt && <p className="text-sm">Ghi sổ · {displayExpiry(receipt.postedAt)}{receipt.postedBy && ` · ${receipt.postedBy}`}</p>}
            {receipt.status === "POSTED" && <p className="text-sm text-muted-foreground">Phiếu này ghi nhận nhập tồn. Thanh toán nhà cung cấp được theo dõi riêng.</p>}
            {canEdit && receipt.status === "DRAFT" && receipt.revision !== null && <div className="flex flex-wrap gap-2">
              <FinishPurchase receipt={receipt} posting />
              <PurchaseEditor key={receipt.revision} receipt={receipt} ingredients={ingredients} suppliers={suppliers} />
              <FinishPurchase receipt={receipt} posting={false} />
            </div>}
          </CardContent></Card>
          <StockTable columns={["Nguyên liệu", "Lượng theo đơn vị cơ sở", "Đơn giá cơ sở", "Thành tiền"]}>
            {(receipt.items ?? []).map((line) => {
              const item = ingredients.find((choice) => choice.id === line.ingredientId);
              return <TableRow key={line.ingredientId}>
                <TableCell>{line.name ?? item?.name}</TableCell><TableCell><Quantity value={line.quantity} unit={item && unitLabels[item.unit]} /></TableCell>
                <TableCell><Quantity value={line.unitPrice} unit="₫" /></TableCell><TableCell><Quantity value={line.lineTotal} unit="₫" /></TableCell>
              </TableRow>;
            })}
          </StockTable>
        </>}
      </div>;
    }
    return <div className="grid gap-5">
      <PageHeader title={title} description="Lập phiếu nháp, kiểm tra các dòng và ghi sổ nhập kho."
        action={canEdit && page === 1 && <PurchaseEditor ingredients={ingredients} suppliers={suppliers} />} />
      {rows.length === 0 ? <NoRows title="Chưa có phiếu nhập trên trang này" /> : <StockTable columns={["Mã phiếu", "Nhà cung cấp", "Tổng tiền", "Trạng thái", "Ghi sổ"]}>
        {rows.slice(0, 30).map((row) => <TableRow key={row.id}>
          <TableCell><Link href={`/admin/purchases?id=${row.id}`} className="font-mono text-xs font-semibold text-primary underline-offset-4 hover:underline">{row.code}</Link></TableCell>
          <TableCell>{row.supplier}</TableCell><TableCell><Quantity value={row.total} unit="₫" /></TableCell>
          <TableCell><Badge variant={row.status === "POSTED" ? "default" : "secondary"}>{purchaseStatusLabels[row.status]}</Badge></TableCell>
          <TableCell>{row.postedAt ? displayExpiry(row.postedAt) : "—"}</TableCell>
        </TableRow>)}
      </StockTable>}
      <Pagination path="/admin/purchases" page={page} more={hasMore} />
    </div>;
  }

  if (section === "stock-movements") {
    const { rows, ingredients, hasMore } = data as InventoryData["stock-movements"];
    return <div className="grid gap-5">
      <PageHeader title={title} description="Tra cứu nhập, xuất pha chế và điều chỉnh đã ghi sổ." />
      <form action="/admin/stock-movements" className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1.5 text-sm font-medium">Lọc nguyên liệu
          <select name="ingredient" defaultValue={ingredient ?? ""} className="h-9 max-w-full rounded-md border border-input bg-card px-2 text-base">
            <option value="">Tất cả</option>
            {ingredients.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <Button variant="outline" type="submit">Áp dụng</Button>
      </form>
      {rows.length === 0 ? <NoRows title="Chưa có biến động trên trang này" /> : <StockTable minWidth="min-w-[1000px]"
        columns={["Thời điểm", "Nguyên liệu", "Loại", "Số lượng", "Đơn giá chốt", "Giá trị", "Chứng từ và lý do", "Người ghi"]}>
        {rows.slice(0, 30).map((row) => <TableRow key={row.id}>
          <TableCell>{displayExpiry(row.at)}</TableCell><TableCell>{row.ingredient}</TableCell>
          <TableCell><Badge variant="secondary">{movementLabels[row.type]}</Badge></TableCell>
          <TableCell><Quantity value={row.quantity} unit={unitLabels[row.unit]} /></TableCell>
          <TableCell><Quantity value={row.unitCost} unit="₫" /></TableCell><TableCell><Quantity value={row.value} unit="₫" /></TableCell>
          <TableCell className="max-w-64 whitespace-normal">
            {row.receipt ? <Link href={`/admin/purchases?id=${row.receiptId}`} className="break-all text-primary hover:underline">{row.receipt}</Link> : row.order}
            {row.reason && <p className="break-words">{row.reason}</p>}
            {row.correctionId && <p className="break-all text-xs text-muted-foreground">Sửa cho {row.correctionId}</p>}
            {row.type === "ADJUSTMENT" && canEdit && <Link className="text-xs text-primary hover:underline"
              href={`/admin/ingredients?ingredient=${row.ingredientId}&correct=${row.id}`}>Ghi điều chỉnh liên kết</Link>}
          </TableCell>
          <TableCell>{row.actor ?? "—"}</TableCell>
        </TableRow>)}
      </StockTable>}
      <Pagination path="/admin/stock-movements" page={page} more={hasMore} ingredient={ingredient} />
    </div>;
  }

  const { rows } = data as InventoryData["inventory-report"];
  const mismatches = rows.filter((row) => !row.matched).length;
  const value = rows.reduce((sum, row) => sum + BigInt(row.value), BigInt(0));
  return <div className="grid gap-5">
    <PageHeader title={title} description="Đối chiếu tồn thực tế với sổ nhập, xuất, điều chỉnh và lượng đang giữ." />
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="flex items-center gap-3 rounded-xl border bg-card px-4 py-3"><ClipboardCheck className="text-primary" aria-hidden />
        <p className="text-sm">{mismatches ? <strong className="text-amber-700 dark:text-amber-300">{mismatches} nguyên liệu có chênh lệch</strong> : "Không có chênh lệch"}</p></div>
      <div className="flex items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3"><p className="text-sm">Giá trị tồn</p>
        <strong><Quantity value={value.toString()} unit="₫" /></strong></div>
    </div>
    {rows.length === 0 ? <NoRows title="Chưa có số liệu tồn kho" /> : <StockTable minWidth="min-w-[1180px]"
      columns={["Nguyên liệu", "Nhập", "Xuất", "Điều chỉnh", "Tồn theo sổ", "Tồn thực tế", "Đang giữ", "Theo đơn", "Khả dụng", "Giá trị tồn", "Đối chiếu"]}>
      {rows.map((row) => <TableRow key={row.id}>
        <TableCell><Identity name={row.name} code={row.code + " · " + unitLabels[row.unit]} /></TableCell>
        {[row.received, row.issued, row.adjusted, row.ledger, row.onHand, row.reserved, row.held, row.available].map((value, index) =>
          <TableCell key={index}><Quantity value={value} /></TableCell>)}
        <TableCell><Quantity value={row.value} unit="₫" /></TableCell>
        <TableCell>{row.matched ? <Badge variant="secondary">Khớp</Badge> : <div className="text-xs font-medium text-amber-700 dark:text-amber-300">
          <p>Chênh tồn {number(row.difference)}</p><p>Chênh giữ {number(row.reservedDifference)}</p>
        </div>}</TableCell>
      </TableRow>)}
    </StockTable>}
  </div>;
}
