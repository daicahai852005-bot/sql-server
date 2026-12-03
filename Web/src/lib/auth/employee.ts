import "server-only";
import { isAuthRetryableFetchError, isAuthSessionMissingError, type User } from "@supabase/supabase-js";
import { createRequestClient } from "@/lib/supabase/server";

const roles = ["ADMIN", "MANAGER", "STAFF", "CASHIER", "WAREHOUSE", "ACCOUNTANT"] as const;
export type EmployeeRole = (typeof roles)[number];

export const roleLabels: Record<EmployeeRole, string> = {
  ADMIN: "Quản trị viên",
  MANAGER: "Quản lý",
  STAFF: "Nhân viên bán hàng / pha chế",
  CASHIER: "Thu ngân",
  WAREHOUSE: "Nhân viên kho",
  ACCOUNTANT: "Kế toán",
};

export const employeeAdministrationRoles: readonly EmployeeRole[] = ["ADMIN"];

type EmployeeClient = NonNullable<Awaited<ReturnType<typeof createRequestClient>>>;

export function isEmployeeRole(role: unknown): role is EmployeeRole {
  return roles.some((knownRole) => knownRole === role);
}

export async function readActiveEmployee(supabase: EmployeeClient, user: User) {
  if (user.is_anonymous || !user.email_confirmed_at) return { status: "forbidden" } as const;

  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, role")
    .eq("id", user.id)
    .eq("active", true)
    .maybeSingle();

  if (error) return { status: "unavailable" } as const;
  if (!data || !isEmployeeRole(data.role)) return { status: "forbidden" } as const;

  return {
    status: "allowed",
    employee: { id: data.id, fullName: data.full_name, role: data.role },
  } as const;
}

export async function authorizeEmployee(allowedRoles?: readonly EmployeeRole[]) {
  const supabase = await createRequestClient();
  if (!supabase) return { status: "unavailable" } as const;

  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) {
    if (isAuthSessionMissingError(error)) return { status: "unauthenticated" } as const;
    if (isAuthRetryableFetchError(error) || (error.status ?? 500) >= 500) {
      return { status: "unavailable" } as const;
    }
    return { status: "unauthenticated" } as const;
  }
  if (!user) return { status: "unauthenticated" } as const;

  const access = await readActiveEmployee(supabase, user);
  if (access.status !== "allowed") return access;
  if (allowedRoles && !allowedRoles.includes(access.employee.role)) {
    return { status: "forbidden" } as const;
  }

  return { ...access, supabase };
}

export const employeeDirectoryLimit = 100;

export async function readEmployeeDirectory(supabase: EmployeeClient) {
  return supabase
    .from("profiles")
    .select("id, full_name, role, active")
    .order("full_name")
    .order("id")
    .limit(employeeDirectoryLimit);
}
