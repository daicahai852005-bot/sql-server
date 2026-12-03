"use server";

import { headers } from "next/headers";
import { randomBytes, randomUUID } from "node:crypto";
import QRCode from "qrcode";
import sharp from "sharp";
import { authorizeEmployee } from "@/lib/auth/employee";
import { qrDestination } from "@/lib/catalog/admin";
import { localMenuImages } from "@/lib/catalog/presentation";
import { hashTableToken, imageBucket, storedImagePattern } from "@/lib/catalog/public";
import { catalogManagementRoles } from "@/lib/catalog/roles";
import type { MenuKind, SessionAction, SessionResult } from "@/lib/catalog/types";
import type { Database } from "@/types/database";

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const maxImage = 750 * 1024;
type MenuInput = Database["public"]["Functions"]["phase5_save_menu"]["Args"]["p_row"];
type MutationResult<T = string> = { data: T } | { error: string };

const errorText = {
  forbidden: "Chỉ Quản trị viên và Quản lý đang hoạt động mới có quyền thực hiện thao tác này.",
  unavailable: "Dịch vụ tạm thời gián đoạn. Vui lòng thử lại.",
  invalid: "Thông tin nhập chưa hợp lệ.",
};

async function mutationAccess() {
  // Next.js checks that the Origin host matches the request host for Server Actions.
  if (!(await headers()).get("origin")) return { status: "forbidden" } as const;
  return authorizeEmployee(catalogManagementRoles);
}

function dbError(code: string, conflict: string) {
  if (code === "23505") return { error: conflict };
  if (["22023", "22P02", "23514", "23503"].includes(code)) return { error: errorText.invalid };
  if (code === "42501") return { error: errorText.forbidden };
  if (code === "P0002") return { error: "Không tìm thấy bản ghi." };
  return { error: errorText.unavailable };
}

function text(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function parsePrice(value: string) {
  return /^[0-9]{1,19}$/.test(value) && BigInt(value) <= BigInt("9223372036854775807");
}

export async function saveMenu(kind: MenuKind, id: string | null, form: FormData): Promise<MutationResult> {
  const access = await mutationAccess();
  if (access.status !== "allowed") return { error: access.status === "unavailable" ? errorText.unavailable : errorText.forbidden };
  if (!["category", "product", "variant", "topping"].includes(kind) || (id !== null && !uuid.test(id))) return { error: errorText.invalid };
  const name = text(form, "name");
  const status = text(form, "active");
  if (!name || name.length > 100 || !["true", "false"].includes(status)) return { error: "Nhập tên hợp lệ và chọn trạng thái." };
  const row: MenuInput = { name, active: status === "true" };

  if (kind !== "category") {
    const price = text(form, "price");
    if (!parsePrice(price)) return { error: "Giá phải là số nguyên VND không âm trong phạm vi hỗ trợ." };
    row.price = price;
  }
  if (kind === "variant") {
    row.productId = text(form, "productId");
    if (!uuid.test(row.productId)) return { error: "Chọn đồ uống cho kích cỡ." };
  }
  if (kind === "product") {
    row.categoryId = text(form, "categoryId");
    row.description = text(form, "description");
    row.toppingIds = [...new Set(form.getAll("toppingIds").map(String))];
    const availability = text(form, "available");
    let image = text(form, "image");
    if (!uuid.test(row.categoryId) || row.description.length > 500 || row.toppingIds.length > 100
      || row.toppingIds.some((key) => !uuid.test(key)) || !["true", "false"].includes(availability)
      || (image && !localMenuImages.some((asset) => asset.image === image) && !storedImagePattern.test(image))) {
      return { error: errorText.invalid };
    }
    row.available = availability === "true";
    const file = form.get("file");
    if (file instanceof File && file.size > 0) {
      if (file.size > maxImage || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        return { error: "Ảnh phải là JPEG, PNG hoặc WebP và nhỏ hơn hoặc bằng 750 KiB." };
      }
      let converted: Buffer;
      try {
        const input = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 16_000_000 });
        const { format, pages } = await input.metadata();
        if (!format || !["jpeg", "png", "webp"].includes(format) || (pages && pages > 1)) {
          return { error: "Định dạng ảnh không được hỗ trợ." };
        }
        converted = await input.rotate().resize(1024, 1024, { fit: "inside", withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
      } catch {
        return { error: "Không đọc được nội dung ảnh hoặc ảnh quá lớn." };
      }
      const key = `${randomUUID()}.webp`;
      const upload = await access.supabase.storage.from(imageBucket).upload(key, converted, {
        contentType: "image/webp", upsert: false, cacheControl: "86400",
      });
      if (upload.error) return { error: "Không tải được ảnh lên kho ảnh." };
      image = `${imageBucket}/${key}`;
    }
    row.image = image;
  }
  const { data, error } = await access.supabase.rpc("phase5_save_menu", { p_kind: kind, p_id: id, p_row: row });
  return error ? dbError(error.code, "Tên đã tồn tại trong phạm vi quản lý này.") : { data };
}

export async function saveTable(id: string | null, form: FormData): Promise<MutationResult> {
  const access = await mutationAccess();
  if (access.status !== "allowed") return { error: access.status === "unavailable" ? errorText.unavailable : errorText.forbidden };
  const code = text(form, "code").toUpperCase();
  const status = text(form, "active");
  if ((id !== null && !uuid.test(id)) || !/^[A-Z0-9][A-Z0-9_-]{0,19}$/.test(code) || !["true", "false"].includes(status)) {
    return { error: "Mã bàn gồm 1–20 ký tự chữ Latin, số, dấu gạch ngang hoặc gạch dưới." };
  }
  const { data, error } = await access.supabase.rpc("phase5_save_table", { p_id: id, p_code: code, p_active: status === "true" });
  if (error?.message === "TABLE_HAS_ORDERS") return { error: "Bàn vẫn có đơn đang xử lý. Hãy xử lý các đơn trước khi ngừng bàn." };
  return error ? dbError(error.code, "Mã bàn đã tồn tại.") : { data };
}

export type QrResult = SessionResult & { url: string; png: string };

export async function changeTableSession(tableId: string, action: SessionAction, expected: string | null): Promise<MutationResult<{ qr: QrResult | null }>> {
  const access = await mutationAccess();
  if (access.status !== "allowed") return { error: access.status === "unavailable" ? errorText.unavailable : errorText.forbidden };
  if (!uuid.test(tableId) || !["open", "close", "rotate"].includes(action)
    || (action !== "open" && (!expected || !uuid.test(expected)))) return { error: errorText.invalid };

  let qr: { url: string; png: string } | null = null;
  let hash: string | null = null;
  if (action !== "close") {
    const origin = qrDestination();
    if (!origin) return { error: "Kiểm tra NEXT_PUBLIC_APP_URL. Dùng HTTPS hoặc HTTP với IPv4 nội bộ khi chạy dev." };
    const token = randomBytes(32).toString("base64url");
    const destination = new URL("/menu", origin);
    destination.searchParams.set("table", token);
    const url = destination.href;
    try {
      qr = { url, png: await QRCode.toDataURL(url, { width: 400, margin: 4, errorCorrectionLevel: "M" }) };
    } catch {
      return { error: "Không tạo được ảnh mã QR." };
    }
    hash = hashTableToken(token);
  }
  const { data, error } = await access.supabase.rpc("phase5_table_session", {
    p_table_id: tableId, p_action: action, p_expected: expected, p_hash: hash,
  });
  if (error?.message === "TABLE_HAS_ORDERS") return { error: "Phiên vẫn có đơn đang xử lý. Hãy xử lý các đơn trước khi đóng hoặc đổi mã." };
  if (error) return dbError(error.code, "Phiên bàn đã thay đổi. Tải lại danh sách trước khi thao tác.");
  return { data: { qr: qr ? { ...data, ...qr } : null } };
}
