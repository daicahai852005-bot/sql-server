import "server-only";
import { NextResponse } from "next/server";
import { accessError } from "@/lib/auth/api-response";
import { isUuid } from "@/lib/ordering/model";
import { isPositiveVnd } from "@/lib/ordering/payment-server";
import { accountingKinds, isBusinessDate, type AccountingRow, type DisbursementInput } from "./model";

const errors = {
  INVALID_ACCOUNTING_INPUT: [400, "Dữ liệu kế toán hoặc khoảng ngày chưa hợp lệ."],
  ACCOUNTING_DOCUMENT_NOT_FOUND: [404, "Không tìm thấy chứng từ đủ điều kiện ghi chi."],
  ACCOUNTING_KEY_CONFLICT: [409, "Mã yêu cầu đã dùng với nội dung khác."],
  DISBURSEMENT_LIMIT: [409, "Số tiền vượt quá số dư của chứng từ."],
  EXPORT_LIMIT: [422, "Báo cáo vượt 10.000 dòng. Hãy chọn khoảng ngày ngắn hơn."],
} as const;

export function accountingError(code: string) {
  if (!Object.hasOwn(errors, code)) return accessError("unavailable");
  const [status, message] = errors[code as keyof typeof errors];
  return NextResponse.json({ error: { code, message } }, { status, headers: { "Cache-Control": "private, no-store" } });
}

function hasKeyAndAmount(value: unknown): value is { key: string; amount: string } & Record<string, unknown> {
  return Boolean(value && typeof value === "object" && "key" in value && isUuid(value.key)
    && "amount" in value && isPositiveVnd(value.amount));
}

export function readExpense(value: unknown) {
  if (!hasKeyAndAmount(value) || typeof value.category !== "string" || typeof value.description !== "string"
    || !isBusinessDate(value.date)) return null;
  const category = value.category.trim();
  const description = value.description.trim();
  if (!category || category.length > 80 || !description || description.length > 250) return null;
  return { p_key: value.key, p_category: category, p_amount: value.amount, p_day: value.date, p_description: description };
}

export function readDisbursement(value: unknown): {
  p_key: string; p_kind: DisbursementInput["kind"]; p_code: string; p_amount: string;
} | null {
  if (!hasKeyAndAmount(value) || value.confirmed !== true || typeof value.code !== "string"
    || (value.kind !== "SUPPLIER_PAYMENT" && value.kind !== "OPERATING_PAYMENT")) return null;
  const code = value.code.trim();
  if (!code || code.length > 100) return null;
  return { p_key: value.key, p_kind: value.kind, p_code: code, p_amount: value.amount };
}

function csvText(value: string) {
  const safe = /^[\s\uFEFF]*[=+\-@\t\r\n]|^[\t\r\n]/u.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function accountingCsv(rows: AccountingRow[], demo: boolean) {
  const columns = ["Loại", "Thời điểm (UTC+07:00)", "Mã chứng từ", "Mã đơn", "Tham chiếu", "Nhóm chi phí",
    "Diễn giải", "Thu/Chi", "Số tiền (VND)", "Phạm vi"];
  const timezone = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  });
  const data = rows.map((row) => [
    accountingKinds[row.kind], timezone.format(new Date(row.at)), row.code, row.orderCode ?? "", row.relatedCode ?? "",
    row.category ?? "", row.description ?? "", row.direction === "IN" ? "Thu" : row.direction === "OUT" ? "Chi" : "",
    row.amount, demo ? "Mô phỏng" : "Thực tế",
  ].map(csvText).join(","));
  return "\uFEFF" + [columns.map(csvText).join(","), ...data].join("\r\n") + "\r\n";
}
