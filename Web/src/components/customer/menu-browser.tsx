"use client";

import { SearchX } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { SearchField } from "@/components/ui/search-field";
import { EmptyState } from "@/components/ui/state";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { normalizeSearch } from "@/lib/catalog/presentation";
import type { PublicCatalog } from "@/lib/catalog/types";
import { ProductCard } from "./customer-parts";
import { ProductDetails } from "./product-customization";

export function MenuBrowser({ menu }: { menu: PublicCatalog }) {
  useEffect(() => { window.dispatchEvent(new Event("bien:menu-ready")); }, []);
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");
  const categories = [{ id: "all", name: "Tất cả" }, ...menu.categories];
  const term = normalizeSearch(search);
  const products = menu.products.filter((product) =>
    (category === "all" || product.categoryId === category)
    && normalizeSearch(`${product.name} ${product.description ?? ""}`).includes(term),
  );

  return (
    <div className="space-y-5">
      <SearchField label="Tìm món" placeholder="Tìm cà phê, trà, matcha…" value={search} onChange={(event) => setSearch(event.target.value)} className="max-w-md" />
      <Tabs value={category} onValueChange={setCategory} className="gap-4">
        <TabsList aria-label="Danh mục món" className="flex-wrap justify-start gap-1 border border-border bg-muted p-1 group-data-[orientation=horizontal]/tabs:h-auto">
          {categories.map(({ id, name }) => (
            <TabsTrigger key={id} value={id} className="h-auto min-h-11 flex-none px-3 text-xs sm:px-4 sm:text-sm">{name}</TabsTrigger>
          ))}
        </TabsList>
        {categories.map(({ id }) => (
          <TabsContent key={id} value={id}>
            {products.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
                {products.map((product, index) => <ProductCard key={product.id} product={product} eager={category === id && index === 0} action={<ProductDetails product={product} />} />)}
              </div>
            ) : (
              <EmptyState title={menu.products.length ? "Không tìm thấy món" : "Thực đơn chưa có món"} description={menu.products.length ? "Thử một từ khóa khác hoặc chọn danh mục khác." : undefined} icon={SearchX} className="rounded-lg border border-dashed border-border bg-card"
                action={(term || category !== "all") && <Button variant="outline" onClick={() => { setSearch(""); setCategory("all"); }}>Xóa bộ lọc</Button>} />
            )}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
