import type { EmployeeRole } from "@/lib/auth/employee";
import type { CustomerOrder, OrderEvent } from "./model";
import type { RefundableCharge } from "./payment-model";

export const orderReaders: readonly EmployeeRole[] = ["ADMIN", "MANAGER", "STAFF", "CASHIER"];
export const orderOperators: readonly EmployeeRole[] = ["ADMIN", "MANAGER", "STAFF"];

export const orderLabels = {
  PENDING: "Chờ tiếp nhận", ACCEPTED: "Đã tiếp nhận", PREPARING: "Đang pha chế",
  READY: "Chờ phục vụ", SERVED: "Đã phục vụ", COMPLETED: "Hoàn thành", CANCELLED: "Đã hủy",
} as const satisfies Record<CustomerOrder["status"], string>;
export const paymentLabels = {
  UNPAID: "Chưa thanh toán", PENDING: "Chờ xác nhận", PAID: "Đã thanh toán", FAILED: "Thất bại",
  PARTIALLY_REFUNDED: "Đã hoàn một phần", REFUNDED: "Đã hoàn tiền",
} as const satisfies Record<CustomerOrder["paymentStatus"], string>;

export type OrderStatus = keyof typeof orderLabels;
export type PaymentStatus = keyof typeof paymentLabels;
export const statuses = Object.keys(orderLabels) as OrderStatus[];
export const activeStatuses = statuses.slice(0, 5);
export const terminalStatuses = statuses.slice(5);

export function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === "string" && Object.hasOwn(orderLabels, value);
}

export type OrderSummary = Pick<CustomerOrder, "id" | "code" | "table" | "createdAt" | "total" | "status" | "paymentStatus"> & {
  updatedAt: string;
  source: "QR" | "POS";
  quantity: number;
  employee: string | null;
  simulatedPayment?: boolean;
};
export type EmployeeOrder = Omit<CustomerOrder, "timeline"> & {
  source: OrderSummary["source"];
  updatedAt: string;
  timeline: (OrderEvent & { employee?: string | null; reason?: string | null })[];
  cancellable: boolean;
  refundableCharge?: RefundableCharge | null;
};
export type OrderPage = {
  orders: OrderSummary[];
  counts: Partial<Record<OrderStatus, number>>;
  pendingRecent: { id: string; code: string; at: string }[];
  hasMore: boolean;
  asOf: string;
};
export type FeedEndpoint = { url: string; key: string };
export type OrderFilters = {
  p_code: string | null;
  p_table: string | null;
  p_status: OrderStatus | null;
  p_payment: PaymentStatus | null;
  p_day: string | null;
  p_oldest: boolean;
  p_history: boolean | null;
  p_page: number;
};
export const firstOrderPage: OrderFilters = {
  p_code: null, p_table: null, p_status: null, p_payment: null, p_day: null,
  p_oldest: false, p_history: false, p_page: 1,
};

export function readOrderFilters(query: URLSearchParams): OrderFilters | null {
  const code = query.get("code")?.trim() || null;
  const table = query.get("table")?.trim() || null;
  const status = query.get("status") || null;
  const payment = query.get("payment") || null;
  const day = query.get("day") || null;
  const page = Number(query.get("page") ?? 1);
  if ((code && !/^[a-z\d-]{1,32}$/i.test(code)) || (table && !/^[a-z\d_-]{1,20}$/i.test(table))
    || (status && !isOrderStatus(status)) || (payment && !Object.hasOwn(paymentLabels, payment))
    || (day && (!/^20\d\d-\d\d-\d\d$/.test(day) || Number.isNaN(Date.parse(day))
      || new Date(day).toISOString().slice(0, 10) !== day))
    || !Number.isInteger(page) || page < 1 || page > 500) return null;
  return {
    p_code: code, p_table: table, p_status: status as OrderStatus | null, p_payment: payment as PaymentStatus | null,
    p_day: day, p_oldest: query.get("sort") === "oldest", p_history: query.get("history") === "true", p_page: page,
  };
}
