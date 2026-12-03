import type { EmployeeRole } from "@/lib/auth/employee";

export const inventoryReaders: readonly EmployeeRole[] = ["ADMIN", "MANAGER", "WAREHOUSE"];
export const inventoryEditors: readonly EmployeeRole[] = ["ADMIN", "WAREHOUSE"];
export const reconciliationReaders: readonly EmployeeRole[] = [...inventoryReaders, "ACCOUNTANT"];
export const inventorySections = ["suppliers", "ingredients", "recipes", "purchases", "stock-movements", "inventory-report"] as const;
export type InventorySection = typeof inventorySections[number];
export const inventoryActions = ["supplier", "ingredient", "recipe", "savePurchase", "postPurchase", "cancelPurchase", "adjust"] as const;
export type InventoryAction = typeof inventoryActions[number];
export function isInventorySection(section: string): section is InventorySection {
  return inventorySections.some((value) => value === section);
}

export const baseUnits = ["g", "ml", "piece"] as const;
export type BaseUnit = typeof baseUnits[number];
export const unitLabels = { g: "g", ml: "ml", piece: "cái", kg: "kg", l: "lít" } as const;
export function purchaseUnits(unit: BaseUnit): (keyof typeof unitLabels)[] {
  return unit === "g" ? ["g", "kg"] : unit === "ml" ? ["ml", "l"] : ["piece"];
}

type StockIdentity = { id: string; code: string; name: string; unit: BaseUnit };
export type IngredientChoice = StockIdentity & { active: boolean };
export type SupplierChoice = { id: string; name: string; active: boolean };
export type Supplier = SupplierChoice & { code: string; phone: string | null; address: string | null };
export type Ingredient = IngredientChoice & {
  onHand: string; reserved: string; available: string; avgCost: string; reorderLevel: string; low: boolean;
};
export type Reconciliation = StockIdentity & Pick<Ingredient, "onHand" | "reserved" | "available"> & {
  ledger: string; held: string; value: string; matched: boolean;
  received: string; issued: string; adjusted: string; difference: string; reservedDifference: string;
};
export type QuantityLine = { ingredientId: string; quantity: string };
export type PriceLine = QuantityLine & { unitPrice: string; lineTotal: string; name: string | null };
export type Recipe = {
  id: string; kind: "product" | "topping"; name: string; variantId: string | null; variant: string | null;
  expected: string; version: number | null; items: QuantityLine[];
};
export type Purchase = {
  id: string; code: string; supplierId: string; supplier: string; status: "DRAFT" | "POSTED" | "CANCELLED";
  total: string; postedAt: string | null; revision: number | null; createdBy: string | null; postedBy: string | null;
  items: PriceLine[] | null;
};
export type Movement = {
  id: string; at: string; type: "IN" | "OUT" | "ADJUSTMENT"; ingredient: string; ingredientId: string; unit: BaseUnit;
  quantity: string; unitCost: string; value: string; order: string | null; receipt: string | null; receiptId: string | null;
  actor: string | null; reason: string | null; correctionId: string | null;
};
export type InventoryData = {
  suppliers: { rows: Supplier[] };
  ingredients: { rows: Ingredient[] };
  recipes: { rows: Recipe[]; ingredients: IngredientChoice[] };
  purchases: { rows: Purchase[]; suppliers: SupplierChoice[]; ingredients: IngredientChoice[]; hasMore: boolean };
  "stock-movements": { rows: Movement[]; ingredients: IngredientChoice[]; hasMore: boolean };
  "inventory-report": { rows: Reconciliation[] };
};

export function inventoryNumber(value: string) {
  const [whole, decimals] = value.split(".");
  const fraction = decimals?.replace(/0+$/, "");
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (fraction ? "," + fraction : "");
}

export const purchaseStatusLabels = { DRAFT: "Nháp", POSTED: "Đã nhập kho", CANCELLED: "Đã hủy nháp" } as const;
export const movementLabels = { IN: "Nhập", OUT: "Xuất pha chế", ADJUSTMENT: "Điều chỉnh" } as const;
