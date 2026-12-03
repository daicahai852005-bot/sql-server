import { ArrowRight, ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { CinematicHero } from "@/components/customer/cinematic-hero";
import { ProductCard, TableIdentification } from "@/components/customer/customer-parts";
import { previewProducts } from "@/components/customer/preview-menu";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <>
      <CinematicHero />
      <section id="gioi-thieu" tabIndex={-1} aria-labelledby="intro-heading" className="bg-cream outline-none">
        <div className="content-width grid gap-6 py-12 md:grid-cols-[1fr_0.8fr] md:items-center md:gap-16 md:py-20 lg:py-24">
          <h2 id="intro-heading" className="max-w-[15ch] font-display text-4xl leading-[1.08] font-semibold tracking-tight text-espresso md:text-5xl lg:text-6xl">Một khoảng nghỉ ở Hiên.</h2>
          <p className="max-w-md border-l border-beige pl-5 text-sm leading-[1.9] text-muted-foreground sm:text-base sm:leading-[1.9]">
            Hiên pha cà phê theo cách quen thuộc của người Việt. Phin nhỏ từng giọt, sữa đặc làm dịu vị đậm. Thực đơn còn có bạc xỉu, matcha và trà trái cây cho những ngày muốn đổi vị.
          </p>
        </div>
      </section>

      <section className="content-width py-12 sm:py-16 lg:py-20" aria-labelledby="featured-heading">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3 sm:mb-8">
          <div>
            <h2 id="featured-heading" className="font-display text-[2rem] leading-tight font-semibold text-espresso sm:text-[2.6rem]">Món tại Hiên</h2>
            <p className="mt-2 text-sm text-muted-foreground">Hình ảnh và giá dùng để xem trước thực đơn.</p>
          </div>
          <Link href="/menu" className="inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-semibold text-espresso hover:underline">
            Tất cả món <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {previewProducts.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
      </section>

      <section aria-labelledby="coffee-story" className="grid bg-espresso text-cream md:grid-cols-2">
        <div className="relative aspect-[1.45] bg-coffee md:aspect-auto md:min-h-[36rem]">
          <Image
            src="/images/hien/coffee-hero.webp"
            alt="Ly cà phê sữa đá bên chiếc phin trên bàn gỗ"
            fill
            sizes="(min-width: 768px) 50vw, 100vw"
            className="object-cover object-[58%_50%]"
          />
        </div>
        <div className="flex flex-col justify-center gap-5 px-5 py-12 sm:px-8 md:px-12 lg:px-[max(3rem,8vw)] lg:py-20">
          <h2 id="coffee-story" className="max-w-[16ch] font-display text-[2.25rem] leading-[1.08] font-semibold tracking-tight sm:text-5xl">Chậm một nhịp cùng chiếc phin.</h2>
          <p className="max-w-md text-sm leading-[1.9] text-cream/90">
            Bột cà phê rang được dàn trong phin rồi gặp nước nóng. Từng giọt cà phê rơi xuống sữa đặc. Khi thêm đá và khuấy nhẹ, vị ngọt vừa đủ làm dịu vị cà phê đậm.
          </p>
        </div>
      </section>

      <section aria-labelledby="menu-entry" className="bg-cream">
        <div className="content-width flex flex-wrap items-end justify-between gap-6 py-12 sm:py-16">
          <div>
            <h2 id="menu-entry" className="font-display text-4xl leading-tight font-semibold tracking-tight text-espresso sm:text-5xl">Thực đơn tại Hiên</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Tìm món theo tên hoặc xem theo nhóm đồ uống.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <TableIdentification />
            <Button asChild className="h-12 gap-4 px-5">
              <Link href="/menu">Xem thực đơn <ArrowUpRight aria-hidden="true" /></Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
