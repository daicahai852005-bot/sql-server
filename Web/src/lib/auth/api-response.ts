import "server-only";
import { NextResponse } from "next/server";

const headers = { "Cache-Control": "private, no-store" };
const errors = {
  unauthenticated: { status: 401, code: "UNAUTHENTICATED", message: "Phiên nhân viên không hợp lệ hoặc đã hết hạn." },
  forbidden: { status: 403, code: "FORBIDDEN", message: "Tài khoản không có quyền thực hiện thao tác này." },
  unavailable: { status: 503, code: "UNAVAILABLE", message: "Dịch vụ tạm thời gián đoạn." },
};

export function accessError(status: keyof typeof errors) {
  const { status: httpStatus, code, message } = errors[status];
  return NextResponse.json({ error: { code, message } }, { status: httpStatus, headers });
}

export function employeeResponse<T>(data: T) {
  return NextResponse.json({ data }, { headers });
}
