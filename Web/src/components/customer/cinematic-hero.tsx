"use client";

import { ArrowDown, ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useCinematicMotion } from "./cinematic-motion";
import { cinematicFallback, cinematicScenes } from "./cinematic-scenes";
import "./cinematic-hero.css";

export function CinematicHero() {
  const hero = useRef<HTMLElement>(null);
  const [posterFailed, setPosterFailed] = useState(false);
  useCinematicMotion(hero);

  const first = cinematicScenes[0];

  return (
    <section ref={hero} className="cinematic-runway" aria-labelledby="cinematic-title" data-cinematic-mode="poster" data-cinematic-scene="1">
      <div className="cinematic-stage" data-cinematic-stage>
        <div className="cinematic-media">
          <picture className="cinematic-frame" data-cinematic-frame>
            {!posterFailed && <source media="(max-width: 767px)" srcSet={first.mobile} />}
            <Image
              src={posterFailed ? cinematicFallback : first.desktop}
              alt={posterFailed ? "Ly cà phê sữa đá bên chiếc phin" : "Hạt cà phê rang trên bàn gỗ dưới ánh sáng ấm"}
              fill
              unoptimized
              sizes="100vw"
              loading="eager"
              fetchPriority="high"
              className="object-cover"
              data-cinematic-poster
              onError={() => setPosterFailed(true)}
            />
          </picture>
          {cinematicScenes.slice(1).map(({ title }) => (
            <div key={title} className="cinematic-frame" data-cinematic-frame aria-hidden="true" />
          ))}
        </div>
        <div className="cinematic-scrim" aria-hidden="true" />

        <div className="cinematic-content content-width">
          <div className="cinematic-copy">
            <p className="mb-4 text-xs font-semibold tracking-[0.2em] text-beige uppercase sm:mb-6">Cà phê phin Việt Nam</p>
            <h1 id="cinematic-title" className="max-w-[14ch] font-display text-[clamp(2.85rem,7.4vw,7.15rem)] leading-[0.99] font-semibold tracking-[-0.045em] text-cream">
              Một ly cà phê, <br className="hidden sm:block" />chút thảnh thơi.
            </h1>
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-cream sm:mt-7 sm:text-base">Từ hạt rang đến ly cà phê sữa đá tại Biển.</p>
            <Button asChild className="mt-6 h-12 gap-4 rounded-sm bg-cream px-5 font-semibold text-espresso hover:bg-beige sm:mt-8">
              <Link href="/menu">Khám phá thực đơn <ArrowUpRight aria-hidden="true" /></Link>
            </Button>
          </div>

          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-end gap-3 border-t border-cream/35 pt-4 sm:gap-6 sm:pt-5">
            <div className="cinematic-caption-stack" aria-hidden="true">
              {cinematicScenes.map(({ title, description }, index) => (
                <div key={title} className="cinematic-caption" data-cinematic-caption>
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                    <span className="cinematic-scene-index text-[0.65rem] font-medium tracking-[0.12em] text-beige tabular-nums">{String(index + 1).padStart(2, "0")} / {String(cinematicScenes.length).padStart(2, "0")}</span>
                    <span className="text-xs font-semibold text-cream sm:text-sm">{posterFailed && index === 0 ? "Cà phê sữa đá tại Biển" : title}</span>
                  </div>
                  <p className="mt-1 hidden text-xs leading-relaxed text-cream/90 sm:block">{posterFailed && index === 0 ? cinematicScenes[4].description : description}</p>
                </div>
              ))}
            </div>
            <a href="#gioi-thieu" className="inline-flex min-h-11 items-center gap-2 rounded-sm px-1 text-xs font-semibold text-cream hover:underline sm:text-sm">
              Bỏ qua giới thiệu <ArrowDown aria-hidden="true" className="size-3.5 shrink-0" />
            </a>
            <div className="cinematic-progress col-span-2 items-center gap-3" aria-hidden="true">
              <span className="text-[0.65rem] font-semibold text-beige">Cuộn để xem</span>
              <span className="h-px max-w-52 flex-1 bg-cream/35">
                <span className="cinematic-progress-fill block h-full bg-beige" data-cinematic-progress />
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
