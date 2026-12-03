"use client";

import { Bell, ClipboardList, Clock3, RefreshCw, Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import type { EmployeeRole } from "@/lib/auth/employee";
import { displayExpiry, menuPrice } from "@/lib/catalog/presentation";
import { activeStatuses, orderLabels, orderOperators, paymentLabels, terminalStatuses,
  type FeedEndpoint, type OrderPage, type OrderStatus, type OrderSummary } from "@/lib/ordering/employee-model";
import { cn } from "@/lib/utils";
import { fetchOrderJson } from "@/lib/ordering/http";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { toast } from "@/components/ui/toaster";
import { Field, selectClass } from "./catalog-controls";
import { OrderDetail } from "./order-detail";
import { useOrderFeed } from "./use-order-feed";

function showWaiting(at: string, now: number) {
  const minutes = Math.max(0, Math.floor((now - Date.parse(at)) / 60_000));
  return minutes < 60 ? `${minutes} phút` : `${Math.floor(minutes / 60)} giờ ${minutes % 60} phút`;
}

const laneTone: Record<OrderStatus, string> = {
  PENDING: "border-terracotta/40 bg-accent", ACCEPTED: "border-input bg-secondary",
  PREPARING: "border-input bg-muted", READY: "border-success/30 bg-success-surface",
  SERVED: "border-input bg-muted", COMPLETED: "border-success/30 bg-success-surface", CANCELLED: "border-input bg-muted",
};

function OrderCard({ order, now, fresh, manage, open }: {
  order: OrderSummary; now: number; fresh: boolean; manage: boolean; open: () => void;
}) {
  return <article className={cn("space-y-3 rounded-lg border bg-card p-3.5 shadow-sm",
    fresh && "border-terracotta ring-2 ring-terracotta/30")} aria-label={`Đơn ${order.code}`}>
    <div className="flex flex-wrap justify-between gap-1">
      <h3 className="font-semibold text-espresso">{order.code}</h3>
      <p className="text-sm font-medium text-coffee">{order.table ? `Bàn ${order.table}` : "Tại quầy"}</p>
    </div>
    <div className="flex flex-wrap gap-1">
      {fresh && <Badge className="bg-terracotta text-white">Đơn mới</Badge>}
      <Badge variant="outline">{orderLabels[order.status]}</Badge>
      <Badge variant="secondary">{paymentLabels[order.paymentStatus]}</Badge>
      {order.simulatedPayment && <Badge variant="outline">Tiền mô phỏng</Badge>}
    </div>
    <div className="grid grid-cols-2 gap-1 border-t pt-3 text-sm">
      <span className="text-muted-foreground">{order.quantity} ly · {order.source}</span>
      <strong className="text-right tabular-nums">{menuPrice(order.total)}</strong>
      <time dateTime={order.createdAt} className="col-span-2 text-xs text-muted-foreground">{displayExpiry(order.createdAt)}</time>
      {activeStatuses.includes(order.status) && <span className="col-span-2 inline-flex items-center gap-1 text-xs text-muted-foreground">
        <Clock3 aria-hidden="true" className="size-3" /> {now ? showWaiting(order.createdAt, now) : "Đang tính thời gian"}
      </span>}
      {order.employee && <span className="col-span-2 text-xs text-muted-foreground">{order.employee}</span>}
    </div>
    <Button className="w-full" variant={order.status === "PENDING" && manage ? "default" : "outline"} onClick={open}>
      {order.status === "PENDING" && manage ? "Xem để tiếp nhận" : "Chi tiết đơn"}
    </Button>
  </article>;
}

function OrderFilterBar({ history, apply }: { history: boolean; apply: (event: FormEvent<HTMLFormElement>) => void }) {
  return <Card className="p-4 shadow-panel">
    <form onSubmit={apply} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7">
      <Field label="Mã đơn"><Input name="code" placeholder="H-…" maxLength={32} pattern="[A-Za-z0-9\-]*" className="h-11" /></Field>
      <Field label="Mã bàn"><Input name="table" placeholder="Ví dụ B03" maxLength={20} pattern="[A-Za-z0-9_\-]*" className="h-11" /></Field>
      <Field label="Trạng thái đơn"><select name="status" className={selectClass}>
        <option value="">Tất cả</option>
        {(history ? terminalStatuses : activeStatuses).map((s) => <option key={s} value={s}>{orderLabels[s]}</option>)}
      </select></Field>
      <Field label="Thanh toán"><select name="payment" className={selectClass}>
        <option value="">Tất cả</option>
        {Object.entries(paymentLabels).map(([s, label]) => <option key={s} value={s}>{label}</option>)}
      </select></Field>
      <Field label="Ngày đặt"><Input name="day" type="date" className="h-11" /></Field>
      <Field label="Sắp xếp"><select name="sort" className={selectClass}>
        <option value="newest">Mới nhất</option><option value="oldest">Cũ nhất</option>
      </select></Field>
      <Button type="submit" className="h-11">Lọc đơn</Button>
    </form>
  </Card>;
}

function chime(audio: AudioContext) {
  if (audio.state !== "running") return;
  const tone = audio.createOscillator();
  const gain = audio.createGain();
  const at = audio.currentTime;
  tone.frequency.value = 740;
  gain.gain.setValueAtTime(0.08, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + 0.24);
  tone.connect(gain).connect(audio.destination);
  tone.start();
  tone.stop(at + 0.24);
}

export function OrdersBoard({ initial, employeeId, role, endpoint }: {
  initial: OrderPage; employeeId: string; role: EmployeeRole; endpoint?: FeedEndpoint;
}) {
  const [data, setData] = useState(initial);
  const [accessLost, setAccessLost] = useState(false);
  const [problem, setProblem] = useState("");
  const [history, setHistory] = useState(false);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [loadedUrl, setLoadedUrl] = useState("history=false&page=1");
  const [detail, setDetail] = useState<OrderSummary>();
  const [version, setVersion] = useState(0);
  const [now, setNow] = useState(0);
  const [sound, setSound] = useState(false);
  const [highlights, setHighlights] = useState<Record<string, number>>({});
  const audio = useRef<AudioContext | null>(null);
  const soundOn = useRef(false);
  const known = useRef(new Map(initial.pendingRecent.map(({ id, at }) => [id, Date.parse(at)])));
  const startedAt = Date.parse(initial.asOf);
  const reload = useRef<() => void>(() => {});
  const refresh = useCallback(() => { reload.current(); }, []);
  const denied = useCallback(() => { setAccessLost(true); }, []);
  const feed = useOrderFeed(employeeId, role, endpoint, refresh, denied, !accessLost);
  const manage = orderOperators.includes(role);
  const url = `history=${history}&page=${page}${query ? `&${query}` : ""}`;

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = window.setInterval(tick, 30_000);
    const first = window.setTimeout(tick, 0);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(first);
      if (audio.current && audio.current.state !== "closed") void audio.current.close().catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (accessLost) return;
    const controller = new AbortController();
    let busy = false;
    let queued = false;
    async function request() {
      if (controller.signal.aborted) return;
      if (busy) { queued = true; return; }
      busy = true;
      try {
        const { response, body } = await fetchOrderJson<OrderPage & { viewer: { id: string; role: EmployeeRole } }>(
          `/api/admin/orders?${url}`, { signal: controller.signal });
        if (response.status === 401 || response.status === 403) { denied(); return; }
        const next = body.data;
        if (!response.ok || !next) throw new Error(body.error?.message ?? "Chưa tải được danh sách đơn.");
        if (controller.signal.aborted) return;
        if (next.viewer.id !== employeeId || next.viewer.role !== role) { denied(); return; }

        const cutoff = Math.max(startedAt, Date.parse(next.asOf) - 15 * 60_000);
        for (const [id, at] of known.current) if (at < cutoff) known.current.delete(id);
        const recent = next.pendingRecent.filter(({ id, at }) => !known.current.has(id) && Date.parse(at) >= cutoff);
        for (const { id, at } of recent) known.current.set(id, Date.parse(at));
        if (recent.length) {
          const until = Date.now() + 90_000;
          setHighlights((previous) => ({
            ...Object.fromEntries(Object.entries(previous).filter(([, expiry]) => expiry > Date.now())),
            ...Object.fromEntries(recent.map(({ id }) => [id, until])),
          }));
          toast.info(recent.length === 1 ? `Đơn mới ${recent[0].code}` : `Có ${recent.length} đơn mới`);
          if (soundOn.current && audio.current) chime(audio.current);
        }
        setData(next);
        setLoadedUrl(url);
        setProblem("");
        setVersion((value) => value + 1);
      } catch (e) {
        if (!controller.signal.aborted) setProblem(e instanceof Error && e.name === "Error" ? e.message : "Chưa tải được danh sách đơn.");
      } finally {
        busy = false;
        if (queued) {
          queued = false;
          void request();
        }
      }
    }
    reload.current = request;
    void request();
    return () => controller.abort();
  }, [url, denied, accessLost, startedAt, employeeId, role]);

  async function toggleSound() {
    if (soundOn.current) { soundOn.current = false; setSound(false); return; }
    try {
      if (!audio.current || audio.current.state === "closed") audio.current = new AudioContext();
      await audio.current.resume();
      soundOn.current = true;
      setSound(true);
      chime(audio.current);
    } catch {
      toast.error("Trình duyệt chưa cho phép phát âm thanh.");
    }
  }
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const search = new URLSearchParams();
    for (const [name, value] of new FormData(event.currentTarget)) {
      if (typeof value === "string" && value.trim()) search.set(name, value.trim());
    }
    setPage(1);
    setQuery(search.toString());
    if (page === 1 && search.toString() === query) refresh();
  }
  function changeSection(next: boolean) {
    if (next === history) return;
    setPage(1);
    setQuery("");
    setHistory(next);
  }

  if (accessLost) return <ErrorState title="Phiên nhân viên đã thay đổi hoặc quyền xem đã hết."
    action={<Button asChild><Link href="/login">Về trang đăng nhập</Link></Button>} />;

  const visible = loadedUrl === url ? data.orders : [];
  const currentDetail = detail && (data.orders.find(({ id }) => id === detail.id) ?? detail);
  return <div className="space-y-5">
    <PageHeader title="Đơn hàng" description="Theo dõi và xử lý đơn tại quán."
      action={<div className="flex flex-wrap items-center gap-2">
        <span role="status" className={cn("inline-flex min-h-9 items-center gap-2 rounded-full border px-3 text-xs font-medium",
          feed === "Đã kết nối" ? "border-success/30 bg-success-surface text-success" : "bg-muted text-muted-foreground")}>
          <span aria-hidden="true" className={cn("size-2 rounded-full", feed === "Đã kết nối" ? "bg-success" : "bg-terracotta")} />{feed}
        </span>
        <Button variant="outline" aria-pressed={sound} onClick={() => void toggleSound()}>
          {sound ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />} Âm báo
        </Button>
        <Button variant="ghost" aria-label="Làm mới bảng đơn" onClick={refresh}><RefreshCw aria-hidden="true" /></Button>
      </div>} />
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3">
      <p className="flex items-center gap-2 text-sm font-semibold text-espresso"><Bell aria-hidden="true" className="size-4 text-terracotta" />
        Chờ tiếp nhận <Badge className="tabular-nums">{data.counts.PENDING ?? 0}</Badge>
      </p>
      <nav aria-label="Chế độ bảng đơn" className="flex gap-1">
        <Button variant={history ? "ghost" : "secondary"} aria-pressed={!history} onClick={() => changeSection(false)}>Đang xử lý</Button>
        <Button variant={history ? "secondary" : "ghost"} aria-pressed={history} onClick={() => changeSection(true)}>Lịch sử</Button>
      </nav>
    </div>
    <OrderFilterBar key={String(history)} history={history} apply={apply} />
    {problem && <ErrorState title={problem} action={<Button variant="outline" onClick={refresh}>Thử lại</Button>} />}
    {loadedUrl !== url && !problem && <p role="status" className="text-sm text-muted-foreground">Đang tải danh sách…</p>}
    <div className={cn("grid items-start gap-3 sm:grid-cols-2", !history && "xl:grid-cols-3 2xl:grid-cols-5")}>
      {(history ? terminalStatuses : activeStatuses).map((status) => {
        const orders = visible.filter((order) => order.status === status);
        return <section key={status} aria-label={orderLabels[status]} className={cn("min-w-0 rounded-xl border p-2.5", laneTone[status])}>
          <header className="mb-2 flex items-center justify-between gap-1 px-1 py-1.5">
            <h2 className="text-sm font-semibold text-espresso">{orderLabels[status]}</h2>
            <Badge variant="outline" className="bg-card">{orders.length}</Badge>
          </header>
          <div className="grid gap-2">
            {orders.map((order) => <OrderCard key={order.id} order={order} now={now}
              fresh={status === "PENDING" && (highlights[order.id] ?? 0) > now} manage={manage} open={() => setDetail(order)} />)}
            {orders.length === 0 && <EmptyState title="Trống trên trang này" icon={ClipboardList} className="rounded-lg border border-dashed bg-card/70 py-4" />}
          </div>
        </section>;
      })}
    </div>
    <div className="flex justify-end gap-2">
      <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>Trang trước</Button>
      <span className="self-center px-2 text-sm tabular-nums">Trang {page}</span>
      <Button variant="outline" disabled={loadedUrl !== url || !data.hasMore} onClick={() => setPage(page + 1)}>Trang sau</Button>
    </div>
    {currentDetail && <OrderDetail key={currentDetail.id} order={currentDetail} liveVersion={version} change={manage} role={role}
      close={() => setDetail(undefined)} updated={refresh} />}
  </div>;
}
