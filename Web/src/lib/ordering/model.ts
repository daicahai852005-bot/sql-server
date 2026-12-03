import type { IceChoice, PublicProduct, SugarChoice } from "@/lib/catalog/types";
import type { InternalInvoice, PaymentOverview } from "./payment-model";

export const orderLimits = { lines: 20, units: 60, quantity: 20, toppings: 5, portions: 3, note: 250 } as const;
export const uuidPattern = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
export const quotePattern = /^[a-f\d]{64}$/;
export type OrderItemInput = {
  productId: string;
  variantId: string | null;
  quantity: number;
  toppings: { id: string; quantity: number }[];
  sugar: SugarChoice;
  ice: IceChoice;
  note: string;
};

export type LineSummary = {
  name: string;
  variant: string | null;
  quantity: number;
  note: string | null;
  sugar: SugarChoice | null;
  ice: IceChoice | null;
  unitPrice: string;
  lineTotal: string;
  toppings: { name: string; price: string; quantity: number }[];
};
export type OrderSession = { id: string; code: string; expiresAt: string };
export type OrderQuote = { id: string; table: string; total: string; lines: LineSummary[] };
export type CustomerOrder = {
  id: string; code: string; table: string; total: string; createdAt: string;
  reservationExpiresAt: string | null;
  status: "PENDING" | "ACCEPTED" | "PREPARING" | "READY" | "SERVED" | "COMPLETED" | "CANCELLED";
  paymentStatus: "UNPAID" | "PENDING" | "PAID" | "FAILED" | "PARTIALLY_REFUNDED" | "REFUNDED";
  lines: LineSummary[];
  updatedAt?: string;
  timeline?: OrderEvent[];
  payment?: PaymentOverview | null;
  invoice?: InternalInvoice | null;
};
export type OrderEvent = { status: CustomerOrder["status"]; at: string; expired?: boolean };
export type CheckoutRequest = { sessionId: string; key: string; items: OrderItemInput[]; quote: string | null };
export type CheckoutResult = { kind: "quote"; quote: OrderQuote } | { kind: "order"; order: CustomerOrder };
export type CartLine = { item: OrderItemInput; summary: LineSummary };

export const choiceLabels = {
  sugar: { NONE: "Không thêm đường", PCT_30: "30%", PCT_50: "50%", PCT_70: "70%", PCT_100: "100%",
    DEFAULT: "Theo công thức", LESS: "Ít đường", MORE: "Thêm đường" },
  ice: { NONE: "Không đá", LESS: "Ít đá", REGULAR: "Đá thường", MORE: "Thêm đá", DEFAULT: "Theo công thức" },
} satisfies { sugar: Record<SugarChoice, string>; ice: Record<IceChoice, string> };

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && uuidPattern.test(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isQuantity(value: unknown, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= max;
}

function isChoice<K extends string>(options: Record<K, string>, value: unknown): value is K {
  return typeof value === "string" && Object.hasOwn(options, value);
}

export function parseItems(value: unknown): OrderItemInput[] | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > orderLimits.lines) return null;
  const result: OrderItemInput[] = [];
  let units = 0;
  for (const entry of value) {
    if (!isRecord(entry)) return null;
    const { productId, variantId, quantity, toppings, sugar, ice, note } = entry;
    if (!isUuid(productId) || (variantId !== null && !isUuid(variantId))
      || !isQuantity(quantity, orderLimits.quantity) || !Array.isArray(toppings)
      || toppings.length > orderLimits.toppings || !isChoice(choiceLabels.sugar, sugar) || !isChoice(choiceLabels.ice, ice)
      || typeof note !== "string" || note.length > orderLimits.note) return null;
    const portions: OrderItemInput["toppings"] = [];
    const picked = new Set<string>();
    for (const option of toppings) {
      if (!isRecord(option) || !isUuid(option.id) || !isQuantity(option.quantity, orderLimits.portions)) return null;
      const id = option.id.toLowerCase();
      if (picked.has(id)) return null;
      picked.add(id);
      portions.push({ id, quantity: option.quantity });
    }
    units += quantity;
    if (units > orderLimits.units) return null;
    result.push({ productId, variantId, quantity, toppings: portions, sugar, ice, note: note.trim() });
  }
  return result;
}

export function parseCheckout(value: unknown): CheckoutRequest | null {
  if (!isRecord(value)) return null;
  const { sessionId, key, quote } = value;
  const items = parseItems(value.items);
  return isUuid(sessionId) && isUuid(key) && items && (quote === null || typeof quote === "string" && quotePattern.test(quote))
    ? { sessionId, key, quote, items }
    : null;
}

export function configurationKey(item: OrderItemInput) {
  return JSON.stringify([
    item.productId, item.variantId, item.sugar, item.ice, item.note.trim(),
    [...item.toppings].sort((a, b) => a.id.localeCompare(b.id)).map(({ id, quantity }) => [id, quantity]),
  ]);
}

export function estimateLine(product: PublicProduct, item: OrderItemInput): LineSummary {
  const variant = product.variants.find(({ id }) => id === item.variantId);
  const toppings = item.toppings.flatMap(({ id, quantity }) => {
    const topping = product.toppings.find((entry) => entry.id === id);
    return topping ? [{ name: topping.name, price: topping.price, quantity }] : [];
  });
  const unitPrice = BigInt(product.price) + BigInt(variant?.price ?? "0");
  const totalPerDrink = unitPrice + toppings.reduce((total, topping) => total + BigInt(topping.price) * BigInt(topping.quantity), BigInt(0));
  return {
    name: product.name, variant: variant?.name ?? null, quantity: item.quantity, note: item.note,
    sugar: item.sugar, ice: item.ice, unitPrice: String(unitPrice), toppings,
    lineTotal: String(totalPerDrink * BigInt(item.quantity)),
  };
}

export function totalLines(lines: LineSummary[]) {
  return lines.reduce((total, line) => total + BigInt(line.lineTotal), BigInt(0)).toString();
}
