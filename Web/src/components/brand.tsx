import { Coffee } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function Brand({ href = "/", compact = false, light = false, prefetch }: {
  href?: string;
  compact?: boolean;
  light?: boolean;
  prefetch?: boolean;
}) {
  return (
    <Link href={href} prefetch={prefetch} aria-label="Biển Cà Phê" className={cn("inline-flex min-h-11 w-fit items-center gap-2.5 rounded-sm", light ? "text-cream" : "text-espresso")}>
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-md", light ? "bg-cream text-espresso" : "bg-espresso text-cream")}>
        <Coffee aria-hidden="true" className="size-[19px]" strokeWidth={1.65} />
      </span>
      {!compact && <span aria-hidden="true" className="whitespace-nowrap font-display text-[1.35rem] leading-none font-semibold">Biển Cà Phê</span>}
    </Link>
  );
}
