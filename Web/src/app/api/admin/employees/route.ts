import { authorizeEmployee, employeeAdministrationRoles, readEmployeeDirectory } from "@/lib/auth/employee";
import { accessError, employeeResponse } from "@/lib/auth/api-response";

export async function GET() {
  const access = await authorizeEmployee(employeeAdministrationRoles);
  if (access.status !== "allowed") return accessError(access.status);

  const { data, error } = await readEmployeeDirectory(access.supabase);
  if (error) return accessError("unavailable");
  return employeeResponse(data.map(({ id, full_name, role, active }) => ({
    id, fullName: full_name, role, active,
  })));
}
