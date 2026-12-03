
import { NextResponse, type NextRequest } from "next/server";
import { isUuid } from "@/lib/ordering/model";
import { readCheckoutBody, sameOrderOrigin } from "@/lib/ordering/server";
import { authenticateStaff, loginStaff, logoutStaff } from "@/lib/sqlserver/staff-auth";
import { staffAccounts, writeStaffAccount } from "@/lib/sqlserver/staff-accounts";
import { pool, SqlRule, sqlServerMode } from "@/lib/sqlserver/db";
import { sqlReadPage, staffReadableRecords } from "@/lib/sqlserver/records";
import { staffDashboard } from "@/lib/sqlserver/dashboard";
import { staffWorkspace } from "@/lib/sqlserver/workspace";
import { staffFinance } from "@/lib/sqlserver/staff-finance";
import { writeSqlRecord } from "@/lib/sqlserver/manage";
import { readSqlOrder } from "@/lib/sqlserver/orders";
import { refundSqlOrder, staffSqlCash } from "@/lib/sqlserver/payments";
import { editSqlSession, orderOperators, orderReaders, paymentOperators, staffOrders, staffTables, tableOperators, transitionSqlOrder } from "@/lib/sqlserver/staff";

type Route = { params: Promise<{ path: string[] }> };
const noStore = { "Cache-Control": "private, no-store" };
const data = (value: unknown) => NextResponse.json({ data: value }, { headers: noStore });
const error = (status: number, code: string, message: string) =>
  NextResponse.json({ error: { code, message } }, { status, headers: noStore });
const messages: Record<string, string> = {
  POSITIVE_MENU_PRICE_REQUIRED: "Đồ uống đang bán cần có giá lớn hơn 0 ₫.",
  POSITIVE_ORDER_TOTAL_REQUIRED: "Đơn có tổng 0 ₫. Hãy hủy đơn và kiểm tra giá bán.",
  RECIPE_CHOICE_INGREDIENT_REQUIRED: "Công thức cần giữ nguyên liệu đang dùng cho lựa chọn đường hoặc đá.",
  INVALID_INPUT: "Thông tin nhập chưa hợp lệ.", RECORD_NOT_FOUND: "Không tìm thấy bản ghi phù hợp.",
  INVALID_MENU_IMAGE: "Ảnh cần là JPEG, PNG hoặc WebP, tối đa 750 KiB.",
  ACCOUNT_PASSWORD_LENGTH: "Mật khẩu cần có từ 12 đến 128 ký tự.",
  ACCOUNT_NOT_FOUND: "Không tìm thấy tài khoản.", ACCOUNT_CHANGED: "Tài khoản vừa được cập nhật. Hãy tải lại danh sách.",
  ACCOUNT_EMAIL_IN_USE: "Email này đã được sử dụng.", ACCOUNT_BUSY: "Danh sách tài khoản đang được cập nhật. Hãy thử lại.",
  ACCOUNT_SELF_RESTRICTED: "Bạn không thể tự khóa hoặc bỏ quyền quản trị của tài khoản đang dùng.",
  ACCOUNT_ADMIN_PROTECTED: "Thông tin quản trị viên ở chế độ chỉ đọc.",
  ACCOUNT_LAST_ADMIN: "Cần giữ ít nhất một quản trị viên đang hoạt động.",
  PRODUCT_NOT_FOUND: "Tên món chưa tồn tại hoặc trùng ở nhiều danh mục.", CATEGORY_NOT_FOUND: "Không tìm thấy danh mục.",
  STOCK_HELD: "Lượng kiểm đếm thấp hơn lượng đang giữ cho đơn.",
  STOCK_CHANGED: "Tồn kho đã thay đổi. Hãy tải lại nguyên liệu trước khi kiểm kê.", UNIT_CHANGED: "Chọn đúng đơn vị cơ sở đã lưu.",
  PURCHASE_UNIT: "Kiểm tra đơn vị của từng nguyên liệu và trạng thái sử dụng.",
  PURCHASE_CHANGED: "Phiếu hoặc nguyên liệu đã đổi trạng thái. Hãy tải lại.",
  RECIPE_CHANGED: "Phiên bản công thức đã đổi. Hãy tải lại trước khi lưu.", DUPLICATE: "Mã hoặc tên đã tồn tại.",
  ORDER_NOT_FOUND: "Không tìm thấy đơn hàng.", ORDER_CHANGED: "Đơn đã đổi trạng thái. Hãy tải lại.",
  INVALID_TRANSITION: "Thao tác chưa phù hợp với trạng thái hiện tại.", PAYMENT_REQUIRED: "Đơn cần được thanh toán đủ trước khi pha chế.",
  COMPLETION_PAYMENT_REQUIRED: "Đơn cần được thanh toán đủ trước khi hoàn thành.",
  PAYMENT_NOT_ALLOWED: "Đơn chưa yêu cầu tiền mặt hoặc đã qua bước thanh toán.",
  ALREADY_PAID: "Đơn đã được ghi nhận thanh toán.", REFUND_NOT_ALLOWED: "Đơn chưa đủ điều kiện để hoàn tiền.",
  REFUND_AMOUNT: "Số tiền hoàn vượt phạm vi cho phép.", IDEMPOTENCY_CONFLICT: "Mã yêu cầu đã được dùng cho thao tác khác.",
  FORBIDDEN: "Bạn chưa có quyền truy cập màn này.", SECTION_NOT_FOUND: "Không tìm thấy phân hệ.",
  TABLE_UNAVAILABLE: "Bàn chưa hoạt động.", ACTIVE_ORDERS: "Phiên bàn còn đơn đang xử lý.",
  SESSION_CHANGED: "Phiên bàn đã thay đổi. Hãy tải lại.", APP_URL_REQUIRED: "Cần đặt NEXT_PUBLIC_APP_URL thành địa chỉ LAN hoặc HTTPS dành cho khách.",
};
const attemptWindow = new Map<string, { expires: number; count: number }>();
function limit(email: string) {
  const now = Date.now();
  if (attemptWindow.size > 500) {
    for (const [key, entry] of attemptWindow) if (entry.expires < now) attemptWindow.delete(key);
    if (attemptWindow.size > 500 && !attemptWindow.has(email)) return false;
  }
  const entry = attemptWindow.get(email);
  if (entry && entry.expires >= now) return ++entry.count <= 10;
  attemptWindow.set(email, { expires: now + 300_000, count: 1 });
  return true;
}

function handleFailure(reason: unknown) {
  if (reason instanceof SqlRule) {
    return error(reason.code === "FORBIDDEN" ? 403 : ["ORDER_NOT_FOUND", "SECTION_NOT_FOUND", "ACCOUNT_NOT_FOUND"].includes(reason.code) ? 404 : 409, reason.code, messages[reason.code] ?? "Dữ liệu đã thay đổi. Hãy tải lại.");
  }
  if (reason instanceof Error && Object.hasOwn(messages, reason.message)) {
    return error(409, reason.message, messages[reason.message]);
  }
  if (typeof reason === "object" && reason && "number" in reason && (reason.number === 2601 || reason.number === 2627)) {
    return error(409, "DUPLICATE", messages.DUPLICATE);
  }
  const code = reason instanceof Error && reason.message === "STOCK_RESERVATION_MISMATCH"
    ? "STOCK_RESERVATION_MISMATCH" : "UNAVAILABLE";
  return error(code === "UNAVAILABLE" ? 503 : 409, code,
    code === "UNAVAILABLE" ? "Không kết nối được SQL Server." : "Tồn giữ và sổ xuất kho không khớp.");
}

export async function GET(request: NextRequest, { params }: Route) {
  if (!sqlServerMode) return error(404, "NOT_FOUND", "Chế độ SQL Server chưa được bật.");
  try {
    const staff = await authenticateStaff(request);
    if (!staff) return error(401, "UNAUTHENTICATED", "Hãy đăng nhập lại.");
    const [section, id, extra, trailing] = (await params).path;
    if (section === "workspace" && id && extra && !trailing) return data(await staffWorkspace(id, extra, staff.role, request.nextUrl.searchParams));
    if (extra) return error(404, "NOT_FOUND", "Không tìm thấy chức năng.");
    if (section === "records" && id) return data(await sqlReadPage(id, staff.role));
    if (section === "finance" && id) return data(await staffFinance(id, request.nextUrl.searchParams, staff.role));
    if (section === "accounts" && !id) return data(await staffAccounts(staff));
    if (section === "dashboard" && !id) return data(await staffDashboard(staff.role));
    if (section === "tables" || section === "orders") {
      if (!(orderReaders as readonly string[]).includes(staff.role)) return error(403, "FORBIDDEN", "Bạn chưa có quyền truy cập.");
      if (!id && section === "tables") return data(await staffTables());
      if (!id) return data(await staffOrders());
      if (section === "orders" && isUuid(id)) return data(await readSqlOrder(await pool(), id));
    }
    return error(404, "NOT_FOUND", "Không tìm thấy chức năng.");
  } catch (reason) { return handleFailure(reason); }
}

export async function POST(request: NextRequest, { params }: Route) {
  if (!sqlServerMode) return error(404, "NOT_FOUND", "Chế độ SQL Server chưa được bật.");
  if (request.headers.has("origin") && !sameOrderOrigin(request)) return error(403, "FORBIDDEN", "Nguồn yêu cầu không hợp lệ.");
  try {
    const [section, id, action, extra] = (await params).path;
    const menuWrite = section === "manage" && id === "menu" && !action && !extra;
    const menuUser = menuWrite ? await authenticateStaff(request) : null;
    if (menuWrite && !menuUser) return error(401, "UNAUTHENTICATED", "Hãy đăng nhập lại.");
    if (menuUser && menuUser.role !== "ADMIN" && menuUser.role !== "MANAGER")
      return error(403, "FORBIDDEN", "Bạn chưa có quyền quản lý đồ uống.");
    const raw = await readCheckoutBody(request, menuWrite ? 1024 * 1024 + 65536 : undefined);
    if (extra || !raw || typeof raw !== "object" || Array.isArray(raw)) return error(400, "INVALID_INPUT", "Dữ liệu không hợp lệ.");
    const body = raw as Record<string, unknown>;
    if (section === "login" && !id) {
      const { email, password } = body;
      if (typeof email !== "string" || typeof password !== "string" ||
        email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        password.length < 1 || password.length > 128) return error(400, "INVALID_INPUT", "Email hoặc mật khẩu không hợp lệ.");
      if (!limit(email.trim().toLowerCase())) return error(429, "THROTTLED", "Vui lòng thử lại sau.");
      const staff = await loginStaff(email, password);
      if (!staff) return error(401, "UNAUTHENTICATED", "Email hoặc mật khẩu không đúng.");
      const sections = staffReadableRecords(staff.role);
      if ((orderReaders as readonly string[]).includes(staff.role)) sections.push("orders", "tables");
      if (staff.role === "ADMIN") sections.push("accounts");
      return data({ ...staff, sections });
    }

    if (section === "logout" && !id) {
      await logoutStaff(request);
      return data({ success: true });
    }
    const staff = menuUser ?? await authenticateStaff(request);
    if (!staff) return error(401, "UNAUTHENTICATED", "Hãy đăng nhập lại.");
    if (section === "accounts") {
      if (!id) return data(await writeStaffAccount(staff, null, "create", body));
      if (isUuid(id) && action && ["update", "active", "password"].includes(action))
        return data(await writeStaffAccount(staff, id.toLowerCase(), action, body));
      return error(400, "INVALID_INPUT", "Thao tác tài khoản chưa hợp lệ.");
    }
    if (section === "manage" && id && !action) return data(await writeSqlRecord(id, staff, body));
    if (!isUuid(id)) return error(400, "INVALID_INPUT", "Mã không hợp lệ.");
    if (section === "tables" && action === "session") {
      if (!(tableOperators as readonly string[]).includes(staff.role)) return error(403, "FORBIDDEN", "Bạn chưa có quyền đổi phiên.");
      const { expected, intent } = body;
      if ((expected === null || isUuid(expected)) && (intent === "open" || intent === "rotate" || intent === "close"))
        return data(await editSqlSession(staff, id, expected, intent));
    }
    if (section === "orders" && action === "transition") {
      if (!(orderOperators as readonly string[]).includes(staff.role)) return error(403, "FORBIDDEN", "Bạn chưa có quyền xử lý đơn.");
      const { expected, target, reason } = body;
      if (typeof expected === "string" && typeof target === "string" && typeof reason === "string" && reason.length <= 250)
        return data(await transitionSqlOrder(staff, id, expected, target, reason.trim()));
    }
    if (section === "orders" && action === "cash" && isUuid(body.key) && body.confirmed === true) {
      if (!(paymentOperators as readonly string[]).includes(staff.role)) return error(403, "FORBIDDEN", "Bạn chưa có quyền thu tiền.");
      return data(await staffSqlCash(staff, id, body.key));
    }
    if (section === "orders" && action === "refund" && isUuid(body.key) && body.confirmed === true) {
      const { reason, cancel, amount } = body;
      if (typeof cancel !== "boolean" || typeof reason !== "string" || !reason.trim() || reason.length > 250 ||
        typeof amount !== "string" || !/^\d{1,16}$/.test(amount)) return error(400, "INVALID_INPUT", "Thông tin hoàn tiền không hợp lệ.");
      const allowed = cancel ? tableOperators : paymentOperators;
      if (!(allowed as readonly string[]).includes(staff.role)) return error(403, "FORBIDDEN", "Bạn chưa có quyền hoàn tiền.");
      return data(await refundSqlOrder(staff, id, body.key, BigInt(amount).toString(), reason.trim(), cancel));
    }
    return error(400, "INVALID_INPUT", "Dữ liệu thao tác chưa hợp lệ.");
  } catch (reason) { return handleFailure(reason); }
}
