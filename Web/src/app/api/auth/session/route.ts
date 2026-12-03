import { authorizeEmployee } from "@/lib/auth/employee";
import { accessError, employeeResponse } from "@/lib/auth/api-response";

export async function GET() {
  const access = await authorizeEmployee();
  if (access.status !== "allowed") return accessError(access.status);
  return employeeResponse(access.employee);
}
