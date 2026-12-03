import "server-only";
import { NextResponse } from "next/server";
import { accessError } from "@/lib/auth/api-response";

const errors = {
  INVALID_FILTER: [400, "Bộ lọc chưa hợp lệ."],
  INVALID_INPUT: [400, "Yêu cầu cập nhật đơn chưa hợp lệ."],
  ORDER_NOT_FOUND: [404, "Không tìm thấy đơn trong phạm vi của bạn."],
  ORDER_CHANGED: [409, "Đơn vừa thay đổi. Hãy kiểm tra trạng thái mới."],
  INVALID_TRANSITION: [409, "Không thể chuyển đơn từ trạng thái hiện tại."],
  REASON_REQUIRED: [422, "Nhập lý do hủy từ 1 đến 250 ký tự."],
  CANCELLATION_BLOCKED: [409, "Đơn có khoản thu đang xử lý, đã ghi nhận hoặc đã xuất nguyên liệu."],
  PAYMENT_REQUIRED: [409, "Cần xác nhận thanh toán trước khi pha chế."],
  COMPLETION_PAYMENT_REQUIRED: [409, "Đơn cần được thanh toán đủ trước khi hoàn thành."],
  INVOICE_NOT_ELIGIBLE: [409, "Dữ liệu món hoặc chứng từ xuất kho của đơn chưa đủ để lập hóa đơn."],
  ORDER_EXPIRED: [409, "Đơn đã hết hạn giữ nguyên liệu."],
  STOCK_RESERVATION_MISMATCH: [409, "Giữ tồn hoặc biến động kho chưa khớp công thức lưu trên đơn. Hãy kiểm tra trước khi tiếp tục."],
  PHASE_DISABLED: [409, "Đơn đã qua pha chế. Quản lý cần xác nhận hoàn tiền và hủy đơn từ phần thanh toán."],
} as const;

export function orderEmployeeError(error: string) {
  if (error === "FORBIDDEN") return accessError("forbidden");
  if (!Object.hasOwn(errors, error)) return accessError("unavailable");
  const [status, message] = errors[error as keyof typeof errors];
  return NextResponse.json({ error: { code: error, message } }, { status, headers: { "Cache-Control": "private, no-store" } });
}
