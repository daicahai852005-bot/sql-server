"use client";

import Image from "next/image";
import { Bot, Send, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type PointerEvent } from "react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { AssistantReply } from "@/lib/customer-assistant";
import "./customer-assistant.css";

type Turn = { question: string; answer: AssistantReply };

function Mascot({ src, className }: { src?: string; className: string }) {
  return src ? (
    <Image src={src} alt="" width={1101} height={1428} sizes="84px" loading="eager" draggable={false} className={className} />
  ) : <Bot aria-hidden="true" className={className} />;
}

const greeting = "Thiếp là chatbot của Biển Cà Phê";
const launcherWidth = 64;
const launcherHeight = 104;
type Position = { x: number; y: number };

function keepVisible({ x, y }: Position): Position {
  const gutter = 10;
  const { clientWidth } = document.documentElement;
  return {
    x: Math.max(gutter, Math.min(x, clientWidth - launcherWidth - gutter)),
    y: Math.max(gutter, Math.min(y, window.innerHeight - launcherHeight - 78)),
  };
}

function AssistantLauncher({ avatar, open, onOpen }: { avatar?: string; open: boolean; onOpen: () => void }) {
  const [position, setPosition] = useState<Position>();
  const [showGreeting, setShowGreeting] = useState(true);
  const drag = useRef<{ id: number; origin: Position; start: Position } | null>(null);
  const moved = useRef(false);

  useEffect(() => {
    const timeout = window.setTimeout(() => setShowGreeting(false), 8_000);
    const resize = () => setPosition(previous => previous && keepVisible(previous));
    window.addEventListener("resize", resize);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener("resize", resize);
    };
  }, []);

  function begin(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    drag.current = { id: event.pointerId, origin: { x: bounds.left, y: bounds.top }, start: { x: event.clientX, y: event.clientY } };
    moved.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function move(event: PointerEvent<HTMLButtonElement>) {
    const current = drag.current;
    if (current?.id !== event.pointerId) return;
    const dx = event.clientX - current.start.x;
    const dy = event.clientY - current.start.y;
    if (!moved.current && Math.hypot(dx, dy) < 6) return;
    moved.current = true;
    setShowGreeting(false);
    setPosition(keepVisible({ x: current.origin.x + dx, y: current.origin.y + dy }));
  }

  function end(event: PointerEvent<HTMLButtonElement>) {
    if (drag.current?.id === event.pointerId) drag.current = null;
  }

  function activate() {
    setShowGreeting(false);
    onOpen();
  }

  function finish(event: PointerEvent<HTMLButtonElement>) {
    const isTap = event.pointerType === "touch" && drag.current?.id === event.pointerId && !moved.current;
    end(event);
    if (isTap) activate();
  }

  function moveWithKeys(event: KeyboardEvent<HTMLButtonElement>) {
    const directions: Record<string, Position> = {
      ArrowLeft: { x: -24, y: 0 }, ArrowRight: { x: 24, y: 0 },
      ArrowUp: { x: 0, y: -24 }, ArrowDown: { x: 0, y: 24 },
    };
    if (!Object.hasOwn(directions, event.key)) return;
    event.preventDefault();
    const bounds = event.currentTarget.getBoundingClientRect();
    const step = directions[event.key];
    setShowGreeting(false);
    setPosition(keepVisible({ x: bounds.left + step.x, y: bounds.top + step.y }));
  }

  return (
    <div className="pointer-events-none fixed z-40"
      style={position ? { left: position.x, top: position.y } : {
        left: "max(0.875rem, env(safe-area-inset-left))",
        bottom: "calc(5rem + env(safe-area-inset-bottom))",
      }}>
      {showGreeting && !open && (
        <p role="status" className="absolute bottom-full left-0 mb-1.5 w-max max-w-[calc(100vw-2rem)] rounded-2xl rounded-bl-sm border border-border bg-background px-3 py-2.5 text-sm leading-snug font-medium text-primary shadow-md">
          {greeting}
        </p>
      )}
      <DialogTrigger type="button" aria-label="Hỏi trợ lý" aria-description="Kéo hoặc dùng phím mũi tên để di chuyển."
        onPointerDown={begin} onPointerMove={move} onPointerUp={finish}
        onPointerCancel={end} onLostPointerCapture={end} onKeyDown={moveWithKeys}
        onClick={event => {
          event.preventDefault();
          if (moved.current && event.detail !== 0) return;
          activate();
        }}
        style={{ width: launcherWidth, height: launcherHeight }}
        className="pointer-events-auto flex touch-none cursor-grab select-none items-center justify-center rounded-xl bg-transparent text-coffee outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:cursor-grabbing">
        {avatar ? (
          <span aria-hidden="true" className={`assistant-mascot ${showGreeting && !open ? "assistant-mascot-waving" : ""}`}>
            <Mascot src={avatar} className="assistant-mascot-body" />
            <Mascot src={avatar} className="assistant-mascot-arm" />
          </span>
        ) : <Bot aria-hidden="true" className="size-10" />}
      </DialogTrigger>
    </div>
  );
}

export function CustomerAssistant({ avatar }: { avatar?: string }) {
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [pendingQuestion, setPendingQuestion] = useState("");
  const [error, setError] = useState("");
  const title = useRef<HTMLHeadingElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const active = useRef<AbortController | null>(null);

  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    if (open && transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight;
  }, [open, turns, pendingQuestion, error]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = draft.trim();
    if (!question || active.current) return;
    const request = new AbortController();
    active.current = request;
    setPendingQuestion(question);
    setDraft("");
    setError("");

    try {
      const response = await fetch("/api/customer-assistant", {
        method: "POST",
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: [...turns.slice(-5).map(turn => turn.question), question] }),
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(13_000)]),
      });
      const payload: { data?: AssistantReply; error?: string } = await response.json();
      if (!response.ok || !payload.data) {
        throw new Error(payload.error || "Thiếp chưa trả lời được. Chàng thử lại nhé.");
      }
      const answer = payload.data;
      if (!request.signal.aborted) setTurns(previous => [...previous.slice(-19), { question, answer }]);
    } catch (reason) {
      if (!request.signal.aborted) {
        setError(reason instanceof TypeError || reason instanceof DOMException || !(reason instanceof Error)
          ? "Thiếp chưa kết nối được. Chàng gửi lại câu hỏi hoặc hỏi nhân viên quán nhé."
          : reason.message);
        setDraft(previous => previous || question);
      }
    } finally {
      active.current = null;
      if (!request.signal.aborted) setPendingQuestion("");
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <AssistantLauncher avatar={avatar} open={open} onOpen={() => setOpen(true)} />
      <DialogContent
        showCloseButton={false}
        onOpenAutoFocus={event => { event.preventDefault(); title.current?.focus(); }}
        className="bottom-[max(0.6rem,env(safe-area-inset-bottom))] left-auto right-2.5 top-auto flex h-[min(35rem,calc(100dvh-1.3rem))] w-[calc(100%-1.25rem)] max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-2xl border-border bg-background p-0 text-foreground shadow-2xl motion-reduce:animate-none sm:right-6 sm:bottom-6 sm:max-w-[26rem]"
      >
        <header className="flex shrink-0 items-center gap-2 border-b border-border bg-secondary px-4 py-3.5 text-secondary-foreground sm:gap-3">
          <Mascot src={avatar} className="h-14 w-10 shrink-0 object-cover text-coffee" />
          <div className="min-w-0 flex-1">
            <DialogTitle ref={title} tabIndex={-1} className="font-display text-lg leading-tight outline-none sm:text-xl">Trợ lý Biển Cà Phê</DialogTitle>
            <DialogDescription className="mt-1 text-xs leading-snug text-muted-foreground">Thực đơn và thông tin quán</DialogDescription>
          </div>
          <DialogClose type="button" aria-label="Đóng trợ lý" className="flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
            <X aria-hidden="true" className="size-5" />
          </DialogClose>
        </header>

        <div ref={transcript} role="log" aria-label="Cuộc trò chuyện" className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-4 text-sm leading-relaxed">
          <p className="max-w-[92%] rounded-2xl rounded-tl-sm border border-border bg-card px-3.5 py-2.5">
            {greeting}. Chàng muốn hỏi về món, mức giá hay cách gọi món ạ?
          </p>
          {turns.map(({ question, answer }, index) => (
            <div key={index} className="flex flex-col gap-3">
              <p className="max-w-[88%] self-end break-words rounded-2xl rounded-tr-sm bg-primary px-3.5 py-2.5 text-primary-foreground">{question}</p>
              <div className="max-w-[95%] break-words rounded-2xl rounded-tl-sm border border-border bg-card px-3.5 py-2.5">
                <p>{answer.text}</p>
                {answer.products.length > 0 && <ul className="mt-2 divide-y divide-border">
                  {answer.products.map(({ name, detail }) => (
                    <li key={name + detail} className="py-2">
                      <p className="font-semibold text-primary">{name}</p>
                      <p className="text-xs leading-relaxed text-muted-foreground">{detail}</p>
                    </li>
                  ))}
                </ul>}
              </div>
            </div>
          ))}
          {pendingQuestion && <>
            <p className="max-w-[88%] self-end break-words rounded-2xl rounded-tr-sm bg-primary px-3.5 py-2.5 text-primary-foreground">{pendingQuestion}</p>
            <p role="status" className="text-xs text-muted-foreground">Thiếp đang xem…</p>
          </>}
          {error && <p role="alert" className="rounded-lg border border-warning/25 bg-warning-surface px-3 py-2 text-warning">{error}</p>}
        </div>

        <form onSubmit={submit} className="flex shrink-0 items-end gap-2 border-t border-border bg-card p-3">
          <label htmlFor="assistant-question" className="sr-only">Câu hỏi cho trợ lý</label>
          <input id="assistant-question" value={draft} onChange={event => setDraft(event.target.value)} placeholder="Nhập câu hỏi…" maxLength={400} autoComplete="off"
            className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-background px-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:text-sm" />
          <button type="submit" aria-label="Gửi câu hỏi" disabled={!draft.trim() || Boolean(pendingQuestion)}
            className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground outline-none hover:bg-coffee focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50">
            <Send aria-hidden="true" className="size-4" />
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
