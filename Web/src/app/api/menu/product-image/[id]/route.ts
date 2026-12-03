
import { isUuid } from "@/lib/ordering/model";
import { pool, rows, sqlServerMode } from "@/lib/sqlserver/db";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!sqlServerMode || !isUuid(id)) return new Response(null, { status: 404 });
  const [product] = await rows<{ image: string }>(await pool(), `
    SELECT p.image_url image FROM dbo.products p JOIN dbo.categories c ON c.id=p.category_id
    WHERE p.id=@id AND p.active=1 AND c.active=1 AND p.image_url LIKE N'data:image/webp;base64,%'`, { id });
  if (!product) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(Buffer.from(product.image.slice("data:image/webp;base64,".length), "base64")), {
    headers: { "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=60" },
  });
}
