import {
  Banknote, BookOpen, Boxes, ChartNoAxesCombined, ClipboardList,
  Coffee, CookingPot, FileText, LayoutDashboard, Package, PackageOpen, PackagePlus,
  Receipt, Settings, ShoppingBag, Table2, Tags, TrendingDown, TrendingUp, Truck, Users, QrCode, CirclePlus,
  type LucideIcon,
} from "lucide-react";
import type { EmployeeRole } from "@/lib/auth/employee";
import { catalogManagementRoles } from "@/lib/catalog/roles";
import { orderReaders } from "@/lib/ordering/employee-model";
import { inventoryReaders, reconciliationReaders } from "@/lib/inventory/model";
import { accountingOperators, invoiceReaders, reportReaders } from "@/lib/accounting/model";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  roles?: readonly EmployeeRole[];
};

const sales = ["MANAGER", "STAFF", "CASHIER"] as const;
const admin = ["ADMIN"] as const;

export const adminNavigation: { label: string; items: NavItem[] }[] = [
  { label: "Tổng quan", items: [{ href: "/admin", label: "Bảng điều khiển", icon: LayoutDashboard }] },
  { label: "Bán hàng", items: [
    { href: "/admin/pos", label: "Bán tại quầy", icon: ShoppingBag, roles: sales },
    { href: "/admin/orders", label: "Đơn hàng", icon: ClipboardList, roles: orderReaders },
    { href: "/admin/tables", label: "Quản lý bàn", icon: Table2, roles: catalogManagementRoles },
    { href: "/admin/qr", label: "Mã QR", icon: QrCode, roles: catalogManagementRoles },
  ] },
  { label: "Thực đơn", items: [
    { href: "/admin/products", label: "Đồ uống", icon: Coffee, roles: catalogManagementRoles },
    { href: "/admin/categories", label: "Danh mục", icon: Tags, roles: catalogManagementRoles },
    { href: "/admin/toppings", label: "Topping", icon: CirclePlus, roles: catalogManagementRoles },
    { href: "/admin/recipes", label: "Công thức", icon: CookingPot, roles: inventoryReaders },
  ] },
  { label: "Kho", items: [
    { href: "/admin/ingredients", label: "Nguyên liệu", icon: Package, roles: inventoryReaders },
    { href: "/admin/suppliers", label: "Nhà cung cấp", icon: Truck, roles: inventoryReaders },
    { href: "/admin/purchases", label: "Phiếu nhập", icon: PackagePlus, roles: inventoryReaders },
    { href: "/admin/stock-movements", label: "Biến động kho", icon: Boxes, roles: inventoryReaders },
  ] },
  { label: "Kế toán", items: [
    { href: "/admin/invoices", label: "Hóa đơn", icon: Receipt, roles: invoiceReaders },
    { href: "/admin/cash-receipts", label: "Phiếu thu", icon: Banknote, roles: accountingOperators },
    { href: "/admin/cash-payments", label: "Phiếu chi", icon: FileText, roles: accountingOperators },
    { href: "/admin/expenses", label: "Chi phí", icon: BookOpen, roles: accountingOperators },
  ] },
  { label: "Báo cáo", items: [
    { href: "/admin/revenue", label: "Doanh thu", icon: TrendingUp, roles: reportReaders },
    { href: "/admin/cost-of-goods", label: "Giá vốn", icon: TrendingDown, roles: reportReaders },
    { href: "/admin/profit", label: "Lợi nhuận", icon: ChartNoAxesCombined, roles: reportReaders },
    { href: "/admin/inventory-report", label: "Tồn kho", icon: PackageOpen, roles: reconciliationReaders },
  ] },
  { label: "Hệ thống", items: [
    { href: "/admin/employees", label: "Danh sách nhân viên", icon: Users, roles: admin },
    { href: "/admin/settings", label: "Cài đặt", icon: Settings, roles: admin },
  ] },
];

export function visibleNavigation(role: EmployeeRole) {
  return adminNavigation
    .map(({ label, items }) => ({ label, items: items.filter(({ roles }) => !roles || roles.includes(role)) }))
    .filter(({ items }) => items.length > 0);
}

export const reservedSections = adminNavigation.flatMap(({ items }) => items)
  .filter(({ href }) => href !== "/admin" && href !== "/admin/employees");
