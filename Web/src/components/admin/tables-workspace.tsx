"use client";

import { Copy, Download, Plus, Printer, QrCode as QrIcon, Table2 } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { changeTableSession, saveTable, type QrResult } from "@/app/admin/catalog-actions";
import { displayExpiry, normalizeSearch } from "@/lib/catalog/presentation";
import type { DiningTable, SessionAction } from "@/lib/catalog/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { SearchField } from "@/components/ui/search-field";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/components/ui/toaster";
import { Field, Pager, selectClass, StatusBadge, StatusField } from "./catalog-controls";
import "./qr-print.css";

const pageSize = 12;
const sessionLabels = { open: "Đang mở", expired: "Hết hạn", closed: "Đã đóng" };

function TableEditor({ table, close }: { table: DiningTable | null; close: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (table?.active && form.get("active") === "false" && !form.has("confirmDeactivate")) {
      setError("Xác nhận việc ngừng hoạt động trước khi lưu.");
      return;
    }
    setBusy(true);
    try {
      const result = await saveTable(table?.id ?? null, form);
      if ("error" in result) return setError(result.error);
      toast.success("Đã lưu thông tin bàn");
      close();
      router.refresh();
    } catch {
      setError("Không gửi được thay đổi. Kiểm tra kết nối rồi thử lại.");
    } finally {
      setBusy(false);
    }
  }

  return <Dialog open onOpenChange={(open) => { if (!open && !busy) close(); }}>
    <DialogContent>
      <DialogHeader><DialogTitle>{table ? "Sửa bàn" : "Thêm bàn"}</DialogTitle>
        <DialogDescription>Mã nhận diện bàn được in cùng mã QR. Ngừng hoạt động sẽ đóng phiên hiện tại.</DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="grid gap-4">
        <Field label="Mã bàn"><Input name="code" defaultValue={table?.code} required maxLength={20} className="h-11" /></Field>
        <StatusField active={table?.active ?? true} editing={!!table} />
        {error && <ErrorState title={error} />}
        <DialogFooter><Button type="submit" disabled={busy}>{busy ? "Đang lưu…" : "Lưu thay đổi"}</Button></DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}

function QrCard({ qr, close }: { qr: QrResult; close: () => void }) {
  const linkField = useRef<HTMLInputElement>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(qr.url);
      toast.success("Đã sao chép đường dẫn");
    } catch {
      linkField.current?.focus();
      linkField.current?.select();
      toast.info("Đã chọn đường dẫn. Nhấn Ctrl+C hoặc dùng lệnh Sao chép của trình duyệt.");
    }
  }

  return <Dialog open onOpenChange={(open) => { if (!open) close(); }}>
    <DialogContent className="max-h-[92dvh] overflow-y-auto">
      <DialogHeader><DialogTitle>Mã QR bàn {qr.code}</DialogTitle>
        <DialogDescription>Lưu hoặc in mã ngay. Khi đóng cửa sổ, tạo mã mới sẽ làm mã này mất hiệu lực.</DialogDescription>
      </DialogHeader>
      <div data-phase5-print className="mx-auto grid w-fit justify-items-center gap-2 rounded-xl border bg-white px-7 py-4 text-center text-espresso">
        <p className="font-display text-2xl font-semibold">Hiên Cà Phê</p>
        <p className="font-semibold">Bàn {qr.code}</p>
        <Image src={qr.png} alt={`Mã QR bàn ${qr.code}`} width={208} height={208} unoptimized />
        <p className="text-xs">Quét để mở thực đơn · Hết hạn {displayExpiry(qr.expiresAt)}</p>
      </div>
      <Field label="Đường dẫn thực đơn"><Input ref={linkField} readOnly value={qr.url} /></Field>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={copy}><Copy aria-hidden="true" /> Sao chép</Button>
        <Button variant="outline" asChild><a href={qr.png} download={`hien-ca-phe-${qr.code}.png`}><Download aria-hidden="true" /> Tải PNG</a></Button>
        <Button onClick={() => window.print()}><Printer aria-hidden="true" /> In thẻ QR</Button>
      </div>
    </DialogContent>
  </Dialog>;
}

export function TablesWorkspace({ tables, qrOnly }: { tables: DiningTable[]; qrOnly: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState<DiningTable | null>();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [qr, setQr] = useState<QrResult | null>(null);
  const filtered = tables.filter((table) => normalizeSearch(table.code).includes(normalizeSearch(query))
    && (filter === "all" || filter === String(table.active) || filter === table.sessionStatus));
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pages);

  async function change(table: DiningTable, action: SessionAction) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await changeTableSession(table.id, action, table.sessionId);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setQr(result.data.qr);
      toast.success(action === "close" ? "Đã đóng phiên bàn" : "Đã tạo mã QR");
      router.refresh();
    } catch {
      setError("Không gửi được thao tác. Tải lại trạng thái phiên rồi thử lại.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="space-y-5">
    <PageHeader title={qrOnly ? "Mã QR" : "Quản lý bàn"} description="Theo dõi phiên của từng bàn và tạo thẻ QR cho khách."
      action={!qrOnly && <Button onClick={() => setEditing(null)}><Plus aria-hidden="true" /> Thêm bàn</Button>} />
    {error && <ErrorState title={error} action={<Button size="sm" variant="outline" onClick={() => { setError(""); router.refresh(); }}>Tải lại danh sách</Button>} />}
    <Card className="gap-0 py-0">
      <div className="grid gap-3 border-b p-4 sm:grid-cols-[1fr_12rem]">
        <SearchField label="Tìm mã bàn" placeholder="Tìm mã bàn" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} />
        <select aria-label="Lọc bàn" value={filter} className={selectClass} onChange={(e) => { setFilter(e.target.value); setPage(1); }}>
          <option value="all">Tất cả bàn</option><option value="true">Hoạt động</option><option value="false">Đã ngừng</option>
          <option value="open">Phiên đang mở</option><option value="expired">Phiên hết hạn</option><option value="closed">Phiên đã đóng</option>
        </select>
      </div>
      {filtered.length === 0 ? <EmptyState title="Không tìm thấy bàn" icon={Table2} /> : <Table aria-label="Danh sách bàn">
        <TableHeader><TableRow><TableHead>Mã bàn</TableHead><TableHead>Trạng thái</TableHead><TableHead>Phiên hiện tại</TableHead><TableHead>Hạn phiên</TableHead>{!qrOnly && <TableHead>Đơn hàng</TableHead>}<TableHead className="text-right">Thao tác</TableHead></TableRow></TableHeader>
        <TableBody>
          {filtered.slice((current - 1) * pageSize, current * pageSize).map((table) => <TableRow key={table.id}>
            <TableCell className="font-semibold">{table.code}</TableCell>
            <TableCell><StatusBadge active={table.active} /></TableCell>
            <TableCell>
              <Badge variant="secondary">{sessionLabels[table.sessionStatus]}</Badge>
              <p className="mt-1 text-xs text-muted-foreground">{table.sessionStatus === "open" ? "Mã đã phát hành" : "Chưa có QR hợp lệ"}</p>
            </TableCell>
            <TableCell className="tabular-nums">{table.expiresAt ? displayExpiry(table.expiresAt) : "—"}</TableCell>
            {!qrOnly && <TableCell className="text-xs tabular-nums">
              <p>{table.pendingOrders ?? "—"} chờ tiếp nhận</p>
              <p>{table.activeOrders ?? "—"} đang xử lý</p>
              <p className="text-muted-foreground">{table.completedOrders ?? "—"} hoàn thành</p>
            </TableCell>}
            <TableCell className="space-x-1 text-right">
              {!qrOnly && <Button variant="ghost" size="sm" aria-label={`Sửa bàn ${table.code}`} onClick={() => setEditing(table)}>Sửa</Button>}
              {table.active && (table.sessionStatus === "open" ? <>
                <ConfirmationDialog title={`Tạo mã mới cho bàn ${table.code}?`} description="Mã cũ sẽ mất hiệu lực ngay. Hãy thay thẻ QR đã in tại bàn." confirmLabel="Đổi mã QR"
                  trigger={<Button variant="outline" size="sm" disabled={busy}>Đổi mã QR</Button>} onConfirm={() => { void change(table, "rotate"); }} />
                <ConfirmationDialog title={`Đóng phiên bàn ${table.code}?`} description="Mã QR của phiên này sẽ hết hiệu lực." confirmLabel="Đóng phiên"
                  trigger={<Button variant="ghost" size="sm" disabled={busy}>Đóng phiên</Button>} onConfirm={() => { void change(table, "close"); }} />
              </> : <Button variant="outline" size="sm" disabled={busy} onClick={() => { void change(table, "open"); }}><QrIcon aria-hidden="true" /> Mở phiên</Button>)}
            </TableCell>
          </TableRow>)}
        </TableBody>
      </Table>}
      <Pager page={current} pages={pages} move={setPage} />
    </Card>
    {editing !== undefined && <TableEditor table={editing} close={() => setEditing(undefined)} />}
    {qr && <QrCard qr={qr} close={() => setQr(null)} />}
  </div>;
}
