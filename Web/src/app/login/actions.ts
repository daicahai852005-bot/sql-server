"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { readActiveEmployee } from "@/lib/auth/employee";
import { clearEmployeeCookies, createRequestClient } from "@/lib/supabase/server";

const rejected = "Không thể đăng nhập bằng thông tin đã nhập.";
const unavailable = "Dịch vụ đăng nhập tạm thời gián đoạn. Vui lòng thử lại.";

export async function login(_previousError: string | null, formData: FormData) {
  // Next.js checks that the Origin host matches the request host for Server Actions.
  if (!(await headers()).get("origin")) return rejected;

  const rawEmail = formData.get("email");
  const password = formData.get("password");
  const email = typeof rawEmail === "string" ? rawEmail.trim() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      || typeof password !== "string" || password.length < 1 || password.length > 1024) {
    return "Vui lòng nhập email và mật khẩu hợp lệ.";
  }

  const supabase = await createRequestClient(true);
  if (!supabase) return unavailable;

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.session || !data.user) {
    if (error?.status === 429) return "Bạn đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau.";
    if ((error?.status ?? 0) >= 500) return unavailable;
    return rejected;
  }

  const access = await readActiveEmployee(supabase, data.user);
  if (access.status !== "allowed") {
    await supabase.auth.signOut({ scope: "local" });
    await clearEmployeeCookies();
    return access.status === "unavailable" ? unavailable : rejected;
  }

  redirect("/admin");
}

export async function logout() {
  if (!(await headers()).get("origin")) return;

  const supabase = await createRequestClient(true);
  const result = await supabase?.auth.signOut({ scope: "local" });
  await clearEmployeeCookies();

  redirect(result?.error ? "/login?logout=local" : "/login");
}
