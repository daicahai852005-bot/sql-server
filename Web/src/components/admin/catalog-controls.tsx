"use client";

import { cloneElement, useId, useState, type ReactElement } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Pagination, PaginationContent, PaginationItem } from "@/components/ui/pagination";

export function StatusBadge({ active }: { active: boolean }) {
  return <Badge variant="outline" className={active ? "bg-success-surface text-success" : "bg-muted text-muted-foreground"}>
    {active ? "Hoạt động" : "Đã ngừng"}
  </Badge>;
}

export function Field({ label, children }: { label: string; children: ReactElement<{ id?: string }> }) {
  const id = useId();
  return <div className="grid gap-2 text-sm">
    <label htmlFor={id} className="font-medium">{label}</label>
    {cloneElement(children, { id })}
  </div>;
}

export const selectClass = "h-11 w-full rounded-md border border-input bg-card px-3 text-sm";

export function StatusField({ active, editing }: { active: boolean; editing: boolean }) {
  const [nextStatus, setNextStatus] = useState(String(active));
  return (
    <>
      <Field label="Trạng thái">
        <select name="active" value={nextStatus} onChange={(event) => setNextStatus(event.target.value)} className={selectClass}>
          <option value="true">Hoạt động</option><option value="false">Đã ngừng</option>
        </select>
      </Field>
      {editing && active && nextStatus === "false" && <label className="flex items-start gap-2 text-xs text-muted-foreground">
        <Input type="checkbox" name="confirmDeactivate" className="mt-0.5 size-4" />
        <span>Xác nhận ngừng hoạt động.</span>
      </label>}
    </>
  );
}

export function Pager({ page, pages, move }: { page: number; pages: number; move: (page: number) => void }) {
  if (pages <= 1) return null;
  return <Pagination className="justify-end p-3">
    <PaginationContent>
      <PaginationItem><Button variant="outline" disabled={page <= 1} onClick={() => move(page - 1)}>Trước</Button></PaginationItem>
      <PaginationItem><span className="px-2 text-sm tabular-nums">Trang {page} / {pages}</span></PaginationItem>
      <PaginationItem><Button variant="outline" disabled={page >= pages} onClick={() => move(page + 1)}>Sau</Button></PaginationItem>
    </PaginationContent>
  </Pagination>;
}
