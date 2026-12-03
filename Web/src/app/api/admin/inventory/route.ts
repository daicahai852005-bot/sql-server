import { NextResponse, type NextRequest } from "next/server";
import { accessError, employeeResponse } from "@/lib/auth/api-response";
import { authorizeEmployee } from "@/lib/auth/employee";
import { inventoryActions, inventoryEditors, inventoryReaders } from "@/lib/inventory/model";
import { readCheckoutBody, sameOrderOrigin } from "@/lib/ordering/server";

const errors = {
  INVALID_INVENTORY_INPUT: [400, "Thông tin kho chưa hợp lệ."],
  INVENTORY_NOT_FOUND: [404, "Không tìm thấy bản ghi kho."],
  INVENTORY_CHANGED: [409, "Dữ liệu kho đã thay đổi. Tải lại trang trước khi thử lại."],
  INGREDIENT_IN_USE: [409, "Nguyên liệu còn được giữ hoặc dùng trong công thức đang hoạt động."],
  INGREDIENT_UNAVAILABLE: [409, "Có nguyên liệu chưa hoạt động hoặc không còn tồn tại."],
  SUPPLIER_UNAVAILABLE: [409, "Nhà cung cấp chưa hoạt động hoặc không còn tồn tại."],
  DUPLICATE_INGREDIENT: [422, "Mỗi nguyên liệu chỉ xuất hiện một lần trong cùng chứng từ hoặc công thức."],
  STOCK_BELOW_RESERVED: [409, "Lượng kiểm đếm không được thấp hơn lượng đang giữ."],
  STOCK_COUNT_UNCHANGED: [422, "Lượng kiểm đếm trùng với tồn thực tế hiện tại."],
  RECIPE_CHOICE_INGREDIENT_REQUIRED: [422, "Giữ nguyên liệu đang dùng cho tùy chọn đường hoặc đá trong công thức."],
  RECIPE_NOT_READY: [422, "Công thức chưa đủ điều kiện sử dụng."],
  DUPLICATE_REFERENCE: [409, "Mã hoặc khóa thao tác đã tồn tại."],
} as const;

function inventoryError(code: keyof typeof errors) {
  const [status, message] = errors[code];
  return NextResponse.json({ error: { code, message } }, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: NextRequest) {
  if (!sameOrderOrigin(request)) return accessError("forbidden");
  const body = await readCheckoutBody(request) as { action?: unknown; row?: unknown } | null;
  const action = inventoryActions.find((value) => value === body?.action);
  const access = await authorizeEmployee(action === "recipe" ? inventoryReaders : inventoryEditors);
  if (access.status !== "allowed") return accessError(access.status);
  if (!action || !body?.row || typeof body.row !== "object" || Array.isArray(body.row)) {
    return inventoryError("INVALID_INVENTORY_INPUT");
  }

  const { data, error } = await access.supabase.rpc("phase9_inventory_write", {
    p_action: action, p_row: body.row as Record<string, unknown>,
  });
  if (!error) return employeeResponse({ id: data });
  if (error.code === "42501") return accessError("forbidden");
  if (Object.hasOwn(errors, error.message)) return inventoryError(error.message as keyof typeof errors);
  if (error.code === "23505") return inventoryError("DUPLICATE_REFERENCE");
  if (["22P02", "22003", "22023", "23502", "23503", "23514"].includes(error.code)) {
    return inventoryError("INVALID_INVENTORY_INPUT");
  }
  return accessError("unavailable");
}
