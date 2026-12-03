
import "server-only";
import type { ConnectionPool, Transaction } from "mssql/msnodesqlv8";
import type { OrderSession } from "@/lib/ordering/model";
import type { IceChoice, PublicCatalog, PublicOption, PublicProduct, ResolvedSession, SugarChoice } from "@/lib/catalog/types";
import { pool, rows } from "./db";

export type SqlConnection = ConnectionPool | Transaction;
type Variant = PublicOption & { productId: string };
type Topping = PublicOption & { productId: string };
type ChoiceRow = { recipeId: string; ingredientId: string; kind: "ice" | "sugar"; choice: SugarChoice | IceChoice; amount: string };
type Quantity = { recipeId: string; ingredientId: string; amount: string; unit: string; version: number };
type CatalogRecipe = { id: string; productId: string; variantId: string | null };
type Session = OrderSession & { tableId: string; active: boolean; closed: boolean; valid: boolean };

export async function sessionByHash(hash: string, connection?: SqlConnection, lock = false) {
  const lockHint = lock ? " WITH (UPDLOCK,HOLDLOCK)" : "";
  const [session] = await rows<Session>(connection ?? await pool(), [
    "SELECT CONVERT(varchar(36),s.id) id, CONVERT(varchar(36), t.id) tableId, t.code,",
    "CONVERT(varchar(35), s.expires_at, 127) expiresAt, t.active,",
    "CAST(CASE WHEN s.closed_at IS NULL THEN 0 ELSE 1 END AS bit) closed,",
    "CAST(CASE WHEN s.expires_at>SYSDATETIMEOFFSET() THEN 1 ELSE 0 END AS bit) valid",
    "FROM dbo.table_sessions s" + lockHint + " JOIN dbo.dining_tables t ON t.id=s.table_id",
    "WHERE s.token_hash=@hash",
  ].join(" "), { hash });
  return session;
}

export async function resolveSqlSession(hash: string): Promise<ResolvedSession> {
  const session = await sessionByHash(hash);
  if (!session) return { status: "invalid" };
  if (session.closed || !session.active) return { status: "closed" };
  if (!session.valid) return { status: "expired" };
  return { status: "valid", code: session.code, expiresAt: session.expiresAt };
}

export async function getSqlCartSession(hash: string): Promise<OrderSession | null> {
  const session = await sessionByHash(hash);
  return session && session.active && session.valid && !session.closed
    ? { id: session.id, code: session.code, expiresAt: session.expiresAt } : null;
}

export async function sqlCatalog(connection?: SqlConnection) {
  const db = connection ?? await pool();
  const categories = await rows<PublicCatalog["categories"][number]>(db,
    "SELECT CONVERT(varchar(36),id) id,name FROM dbo.categories WHERE active=1 ORDER BY name");
  const products = await rows<Omit<PublicProduct, "variants" | "toppings">>(db, `
    SELECT CONVERT(varchar(36),p.id) id, CONVERT(varchar(36),p.category_id) categoryId,
           p.name,p.description,CASE WHEN p.image_url LIKE N'data:image/webp;base64,%'
             THEN N'/api/menu/product-image/'+CONVERT(varchar(36),p.id)+N'?v='+CONVERT(varchar(26),DATEDIFF_BIG(millisecond,'2000-01-01',p.updated_at))
             ELSE p.image_url END image,CONVERT(varchar(22),p.base_price) price,p.available
    FROM dbo.products p JOIN dbo.categories c ON c.id=p.category_id
    WHERE p.active=1 AND c.active=1 ORDER BY p.name`);
  const variants = await rows<Variant>(db, `
    SELECT CONVERT(varchar(36),v.id) id,CONVERT(varchar(36),v.product_id) productId,
           v.name,CONVERT(varchar(22),v.price_delta) price,v.active available
    FROM dbo.product_variants v WHERE v.active=1 ORDER BY v.price_delta,v.name`);
  const toppings = await rows<Topping>(db, `
    SELECT CONVERT(varchar(36),t.id) id,CONVERT(varchar(36),x.product_id) productId,
           t.name,CONVERT(varchar(22),t.price) price,t.active available
    FROM dbo.product_toppings x JOIN dbo.toppings t ON t.id=x.topping_id
    WHERE t.active=1 AND EXISTS (SELECT 1 FROM dbo.topping_recipe_items ri WHERE ri.topping_id=t.id)
      AND NOT EXISTS (SELECT 1 FROM dbo.topping_recipe_items ri JOIN dbo.ingredients i ON i.id=ri.ingredient_id
        WHERE ri.topping_id=t.id AND i.active=0)
    ORDER BY t.name`);
  const recipes = await rows<CatalogRecipe>(db, `
    SELECT CONVERT(varchar(36),r.id) id,CONVERT(varchar(36),r.product_id) productId,
           CONVERT(varchar(36),r.variant_id) variantId
    FROM dbo.recipes r WHERE r.active=1
    AND EXISTS (SELECT 1 FROM dbo.recipe_items ri WHERE ri.recipe_id=r.id)
    AND NOT EXISTS (SELECT 1 FROM dbo.recipe_items ri JOIN dbo.ingredients i ON i.id=ri.ingredient_id
      WHERE ri.recipe_id=r.id AND i.active=0)`);
  const choices = await rows<ChoiceRow>(db, `
    SELECT CONVERT(varchar(36),recipe_id) recipeId,CONVERT(varchar(36),ingredient_id) ingredientId,kind,choice,
      CONVERT(varchar(26),CONVERT(bigint,quantity * 1000000)) amount
    FROM dbo.recipe_customizations a
    WHERE NOT EXISTS (SELECT 1 FROM dbo.recipe_customizations b
      WHERE b.recipe_id=a.recipe_id AND b.ingredient_id=a.ingredient_id AND b.kind<>a.kind)`);
  const menu: PublicCatalog = {
    categories,
    products: products.map((product) => {
      const options = recipes.filter((recipe) => recipe.productId === product.id);
      const productVariants = variants.filter((variant) => variant.productId === product.id)
        .map(({ id, name, price }) => ({ id, name, price, available: options.some((recipe) => recipe.variantId === id) }));
      return {
        ...product, available: product.available && options.length > 0,
        variants: productVariants,
        toppings: toppings.filter((topping) => topping.productId === product.id)
          .map(({ id, name, price, available }) => ({ id, name, price, available })),
        recipes: options.map(({ id, productId, variantId }) => ({
          productId, variantId,
          sugar: choices.filter((choice) => choice.recipeId === id && choice.kind === "sugar").map((row) => row.choice as SugarChoice),
          ice: choices.filter((choice) => choice.recipeId === id && choice.kind === "ice").map((row) => row.choice as IceChoice),
        })),
      };
    }),
  };
  return { menu, recipes, choices };
}

export async function recipeQuantities(db: SqlConnection) {
  const quantities = await rows<Quantity>(db, `
    SELECT CONVERT(varchar(36),r.id) recipeId, CONVERT(varchar(36),i.id) ingredientId,
      CONVERT(varchar(26),CONVERT(bigint,ri.quantity * 1000000)) amount,i.unit,r.version
    FROM dbo.recipes r JOIN dbo.recipe_items ri ON ri.recipe_id=r.id
      JOIN dbo.ingredients i ON i.id=ri.ingredient_id WHERE r.active=1 AND i.active=1`);
  const toppings = await rows<Quantity>(db, `
    SELECT CONVERT(varchar(36),ri.topping_id) recipeId, CONVERT(varchar(36),i.id) ingredientId,
      CONVERT(varchar(26),CONVERT(bigint,ri.quantity * 1000000)) amount,i.unit,1 version
    FROM dbo.topping_recipe_items ri JOIN dbo.ingredients i ON i.id=ri.ingredient_id WHERE i.active=1`);
  return { quantities, toppings };
}
