"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { configurationKey, isUuid, parseItems, type CartLine, type LineSummary, type OrderSession } from "@/lib/ordering/model";
import { newOperationKey as newKey } from "@/lib/ordering/http";

const storageKey = "hien-cart-v1";
const sessionPages = new Set(["/menu", "/cart", "/checkout", "/order"]);
const money = /^\d{1,25}$/;

type CartRecord = { scope: string; key: string; lines: CartLine[]; lastOrderId?: string };
type SessionCheck =
  | { path: string; status: "valid"; session: OrderSession }
  | { path: string; status: "invalid" | "unavailable"; tableCode?: string };
type CartContextValue = {
  session: OrderSession | null;
  tableCode?: string;
  retrySession: () => void;
  status: SessionCheck["status"] | "loading";
  key: string | null;
  lines: CartLine[];
  lastOrderId?: string;
  save: (line: CartLine, replacing?: string) => boolean;
  remove: (key: string) => void;
  quantity: (key: string, quantity: number) => void;
  clear: () => void;
  complete: (scope: string, key: string, orderId: string) => void;
};

const CartContext = createContext<CartContextValue | null>(null);

function validSummary(value: LineSummary, item: CartLine["item"]) {
  return value && typeof value.name === "string" && (typeof value.variant === "string" || value.variant === null)
    && typeof value.unitPrice === "string" && money.test(value.unitPrice)
    && typeof value.lineTotal === "string" && money.test(value.lineTotal)
    && value.quantity === item.quantity && (value.note === item.note || value.note === null)
    && value.sugar === item.sugar && value.ice === item.ice && Array.isArray(value.toppings)
    && value.toppings.length === item.toppings.length
    && value.toppings.every((topping) => topping && typeof topping.name === "string"
      && typeof topping.price === "string" && money.test(topping.price)
      && Number.isInteger(topping.quantity) && topping.quantity >= 1 && topping.quantity <= 3);
}

function load(scope: string): CartRecord {
  try {
    const record = JSON.parse(localStorage.getItem(storageKey) ?? "null") as CartRecord | null;
    if (record?.scope === scope && isUuid(record.key) && Array.isArray(record.lines)
      && (!record.lastOrderId || isUuid(record.lastOrderId))) {
      if (record.lines.length === 0) return record;
      const items = parseItems(record.lines.map((line) => line?.item));
      if (items && record.lines.every(({ summary }, index) => validSummary(summary, items[index]))) return record;
    }
  } catch {
    // The cart also works for the current navigation when storage is unavailable.
  }
  return { scope, key: newKey(), lines: [] };
}

function withQuantity(line: CartLine, quantity: number): CartLine {
  const perDrink = BigInt(line.summary.unitPrice) + line.summary.toppings.reduce(
    (total, topping) => total + BigInt(topping.price) * BigInt(topping.quantity), BigInt(0));
  return {
    item: { ...line.item, quantity },
    summary: { ...line.summary, quantity, lineTotal: String(perDrink * BigInt(quantity)) },
  };
}

export function CartProvider({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [check, setCheck] = useState<SessionCheck>();
  const [record, setRecord] = useState<CartRecord | null>(null);
  const current = useRef<CartRecord | null>(null);
  const retry = useRef<() => void>(() => {});
  const replace = useCallback((next: CartRecord | null) => {
    current.current = next;
    setRecord(next);
    try {
      if (next) localStorage.setItem(storageKey, JSON.stringify(next));
      else localStorage.removeItem(storageKey);
    } catch {
      // Keep the in-memory cart.
    }
  }, []);

  useEffect(() => {
    if (!sessionPages.has(path)) return;
    let disposed = false;
    let request: AbortController | undefined;
    let timer: number | undefined;
    async function refresh() {
      if (request || disposed) return;
      const controller = new AbortController();
      request = controller;
      const deadline = window.setTimeout(() => controller.abort(), 10_000);
      window.clearTimeout(timer);
      let wait = 20_000;
      try {
        const response = await fetch("/api/cart/session", { cache: "no-store", signal: controller.signal });
        if (disposed) return;
        if (response.ok) {
          const { data: session } = await response.json() as { data: OrderSession };
          if (disposed) return;
          if (!isUuid(session?.id) || typeof session.code !== "string" || !session.code
            || !Number.isFinite(Date.parse(session.expiresAt))) throw new Error("Invalid session response");
          if (current.current?.scope !== session.id) replace(load(session.id));
          setCheck({ path, status: "valid", session });
          const serverTime = response.headers.get("date");
          wait = Math.max(1000, Math.min(wait, Date.parse(session.expiresAt) - (serverTime ? Date.parse(serverTime) : Date.now())));
        } else if (response.status === 401) {
          replace(null);
          setCheck({ path, status: "invalid" });
        } else {
          const body = await response.json();
          if (!disposed) setCheck({ path, status: "unavailable",
            tableCode: typeof body?.tableCode === "string" ? body.tableCode : undefined });
        }
      } catch {
        if (!disposed) setCheck({ path, status: "unavailable" });
      } finally {
        window.clearTimeout(deadline);
        request = undefined;
        if (!disposed) timer = window.setTimeout(refresh, wait);
      }
    }
    retry.current = refresh;
    void refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    return () => {
      disposed = true;
      request?.abort();
      window.clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [path, replace]);

  const status = check?.path === path ? check.status : "loading";
  const session = check?.path === path && check.status === "valid" ? check.session : null;
  const active = session && record?.scope === session.id ? record : null;

  function update(transform: (lines: CartLine[]) => CartLine[]) {
    const prior = current.current;
    if (!prior || prior.scope !== session?.id || Date.parse(session.expiresAt) <= Date.now()) return false;
    const lines = transform(prior.lines);
    if (lines.length && !parseItems(lines.map(({ item }) => item))) return false;
    replace({ ...prior, key: newKey(), lines });
    return true;
  }

  const value: CartContextValue = {
    session, status, tableCode: check?.status === "valid" ? check.session.code : check?.tableCode,
    retrySession: () => retry.current(),
    key: active?.key ?? null, lines: active?.lines ?? [], lastOrderId: active?.lastOrderId,
    save(line, replacing) {
      return update((lines) => {
        const key = configurationKey(line.item);
        const kept = lines.filter(({ item }) => configurationKey(item) !== replacing);
        const matching = kept.find(({ item }) => configurationKey(item) === key);
        return matching ? kept.map((entry) => entry === matching ? withQuantity(line, line.item.quantity + matching.item.quantity) : entry) : [...kept, line];
      });
    },
    remove(key) {
      update((lines) => lines.filter(({ item }) => configurationKey(item) !== key));
    },
    quantity(key, quantity) {
      update((lines) => lines.map((line) => configurationKey(line.item) === key ? withQuantity(line, quantity) : line));
    },
    clear() {
      update(() => []);
    },
    complete(scope, key, orderId) {
      const prior = current.current;
      if (!prior || prior.scope !== scope) return;
      replace(prior.key === key ? { scope, key: newKey(), lines: [], lastOrderId: orderId } : { ...prior, lastOrderId: orderId });
    },
  };
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error("CartProvider is required");
  return value;
}
