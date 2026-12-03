import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { authorizeEmployee } from "@/lib/auth/employee";

// Request-scoped only. Each protected page rechecks the live employee profile.
export const getAdminAccess = cache(async () => {
  const access = await authorizeEmployee();
  if (access.status === "unauthenticated") redirect("/login");
  return access;
});
