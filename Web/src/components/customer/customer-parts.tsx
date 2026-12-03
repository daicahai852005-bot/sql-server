import { Coffee, MapPin } from "lucide-react";
import Image from "next/image";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { menuPrice } from "@/lib/catalog/presentation";
import { cn } from "@/lib/utils";

export function TableIdentification({ tableCode }: { tableCode?: string }) {
  return (
    <Badge variant="outline" className="gap-1.5 rounded-full border-input/60 bg-card/55 px-3 py-1.5 text-xs font-medium text-espresso">
      <MapPin aria-hidden="true" className="size-3.5 text-coffee" />
      {tableCode ? `Bàn ${tableCode}` : "Chưa xác định bàn"}
    </Badge>
  );
}

type CardProduct = { name: string; description: string | null; price: number | string; image: string | null; available?: boolean };

export function ProductImage({ image, sizes, className, alt = "", eager = false }: {
  image: string | null; sizes: string; className?: string; alt?: string; eager?: boolean;
}) {
  return (
    <div className={cn("relative grid place-items-center overflow-hidden bg-secondary", className)}>
      {image
        ? <Image src={image} alt={alt} fill unoptimized={image.startsWith("http")} loading={eager ? "eager" : "lazy"} sizes={sizes} className="object-cover" />
        : <Coffee aria-hidden="true" className="size-9 text-muted-foreground" />}
    </div>
  );
}

export function ProductCard({ product, action, eager = false }: { product: CardProduct; action?: ReactNode; eager?: boolean }) {
  return (
    <article className="relative flex min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-card">
      <div className="relative">
        <ProductImage image={product.image} eager={eager} className="aspect-[1.2]" sizes="(min-width: 1120px) 280px, (min-width: 640px) 42vw, 45vw" />
        {product.available === false && <Badge variant="secondary" className="absolute top-2 left-2 shadow-sm">Tạm hết</Badge>}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3 sm:p-4">
        <h3 className="font-display text-lg leading-tight font-semibold text-espresso sm:text-[1.35rem]">{product.name}</h3>
        <p className="mb-1 flex-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">{product.description}</p>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <p className="text-sm font-semibold text-espresso tabular-nums">{menuPrice(product.price)}</p>
          {action}
        </div>
      </div>
    </article>
  );
}
