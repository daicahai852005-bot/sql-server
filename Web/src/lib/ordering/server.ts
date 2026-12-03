import "server-only";
import { createClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { customerCookie, hashTableToken, isTableToken } from "@/lib/catalog/public";
import type { Database } from "@/types/database";

// The service credential is used exclusively for customer ordering and payment RPCs in server routes.
export function orderingClient() {
  const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
  return url && key ? createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  }) : null;
}

const noStore = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
const errors = {
  INVALID_SESSION: [401, "Phiên bàn đã hết hiệu lực. Hãy quét lại mã QR tại bàn."],
  INVALID_CART: [400, "Giỏ hàng không hợp lệ. Hãy kiểm tra số lượng và lựa chọn."],
  INVALID_OPTION: [422, "Một lựa chọn không còn khả dụng. Hãy chỉnh lại món trong giỏ hàng."],
  PRODUCT_UNAVAILABLE: [409, "Có món đã ngừng phục vụ. Hãy cập nhật giỏ hàng."],
  RECIPE_UNAVAILABLE: [409, "Món hoặc kích cỡ hiện chưa sẵn sàng. Hãy chọn món khác."],
  OUT_OF_STOCK: [409, "Không đủ nguyên liệu cho giỏ hàng. Hãy giảm số lượng hoặc chọn món khác."],
  POSITIVE_ORDER_TOTAL_REQUIRED: [422, "Giỏ hàng cần có tổng tiền lớn hơn 0 ₫. Hãy chọn món khác."],
  PRICE_LIMIT: [422, "Tổng tiền vượt giới hạn. Hãy giảm số lượng."],
  IDEMPOTENCY_CONFLICT: [409, "Mã gửi đơn đã được dùng cho giỏ hàng khác. Hãy kiểm tra đơn trước khi gửi lại."],
  ORDER_NOT_FOUND: [404, "Không tìm thấy đơn trong phiên bàn hiện tại."],
  FORBIDDEN: [403, "Yêu cầu gửi đơn không hợp lệ."],
  UNAVAILABLE: [503, "Dịch vụ đặt món tạm thời gián đoạn. Hãy thử lại."],
} as const;

export function orderingData<T>(data: T) {
  return NextResponse.json({ data }, { headers: noStore });
}

export function orderingError(code: string, tableCode?: string) {
  const known = (Object.hasOwn(errors, code) ? code : "UNAVAILABLE") as keyof typeof errors;
  const [status, message] = errors[known];
  return NextResponse.json({ error: { code: known, message }, tableCode }, { status, headers: noStore });
}

export function sessionHash(request: NextRequest) {
  const token = request.cookies.get(customerCookie)?.value;
  return isTableToken(token) ? hashTableToken(token) : null;
}

export function sameOrderOrigin(request: NextRequest) {
  try {
    const origin = new URL(request.headers.get("origin") ?? "");
    const protocol = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.slice(0, -1);
    return origin.host === request.headers.get("host") && origin.protocol === protocol + ":";
  } catch {
    return false;
  }
}

export async function readCheckoutBody(request: NextRequest, limit = 64 * 1024): Promise<unknown> {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json" || !request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let content = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return JSON.parse(content + decoder.decode());
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        return null;
      }
      content += decoder.decode(value, { stream: true });
    }
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}
