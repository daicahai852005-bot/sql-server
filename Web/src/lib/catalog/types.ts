export type MenuKind = "category" | "product" | "variant" | "topping";
export type MenuEntry = { id: string; name: string; active: boolean };
export type AdminProduct = MenuEntry & {
  categoryId: string; available: boolean; description: string | null;
  price: string; image: string | null; toppingIds: string[];
};
export type AdminVariant = MenuEntry & { productId: string; price: string };
export type AdminTopping = MenuEntry & { price: string };
export type AdminCatalog = {
  categories: MenuEntry[]; products: AdminProduct[]; variants: AdminVariant[]; toppings: AdminTopping[];
};
export type PublicOption = { id: string; name: string; price: string; available: boolean };
type LegacyChoice = "DEFAULT" | "LESS" | "NONE" | "MORE";
export type SugarChoice = LegacyChoice | "PCT_30" | "PCT_50" | "PCT_70" | "PCT_100";
export type IceChoice = LegacyChoice | "REGULAR";
export type RecipeChoices = { productId: string; variantId: string | null; sugar: SugarChoice[]; ice: IceChoice[] };
export type PublicProduct = {
  id: string; name: string; categoryId: string; description: string | null;
  image: string | null; price: string; available: boolean; variants: PublicOption[]; toppings: PublicOption[];
  recipes?: RecipeChoices[];
};
export type PublicCatalog = { categories: Pick<MenuEntry, "id" | "name">[]; products: PublicProduct[] };
export type DiningTable = {
  id: string; code: string; active: boolean; sessionId: string | null; expiresAt: string | null;
  sessionStatus: "open" | "expired" | "closed";
  pendingOrders?: number;
  activeOrders?: number;
  completedOrders?: number;
};
export type ResolvedSession = { status: "valid"; code: string; expiresAt: string }
  | { status: "invalid" | "expired" | "closed" | "unavailable" };
export type SessionAction = "open" | "rotate" | "close";
export type SessionResult = { id: string; code: string; expiresAt: string };
