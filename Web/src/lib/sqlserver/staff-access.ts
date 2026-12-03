import type { EmployeeRole } from "@/lib/auth/employee";
import type { CustomerOrder } from "@/lib/ordering/model";

export const orderReaders: readonly EmployeeRole[] = ["ADMIN", "MANAGER", "STAFF", "CASHIER"];
export const orderSupervisors: readonly EmployeeRole[] = ["ADMIN", "MANAGER"];
export const cashOperators: readonly EmployeeRole[] = ["ADMIN", "CASHIER"];
export const stockReaders: readonly EmployeeRole[] = ["ADMIN", "MANAGER", "WAREHOUSE"];
export const stockOperators: readonly EmployeeRole[] = ["ADMIN", "WAREHOUSE"];
export const inventoryReportReaders: readonly EmployeeRole[] = [...stockReaders, "ACCOUNTANT"];

export function canTransitionStaffOrder(role: EmployeeRole, target: string) {
  return orderSupervisors.includes(role) || (role === "STAFF" && (target === "PREPARING" || target === "SERVED"));
}

export function canReadOrderAmounts(role: EmployeeRole) {
  return orderSupervisors.includes(role) || role === "CASHIER";
}

export function staffOrderDetail(role: EmployeeRole, order: CustomerOrder) {
  if (canReadOrderAmounts(role)) return order;

  const { id, code, table, createdAt, status, paymentStatus, timeline } = order;
  return {
    id, code, table, createdAt, status, paymentStatus, timeline,
    lines: order.lines.map(({ name, variant, quantity, note, sugar, ice, toppings }) => ({
      name, variant, quantity, note, sugar, ice,
      toppings: toppings.map(({ name, quantity }) => ({ name, quantity })),
    })),
  };
}
