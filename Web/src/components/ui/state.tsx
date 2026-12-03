import { CircleAlert, Inbox, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type StateProps = {
  title: string;
  description?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  className?: string;
};

export function EmptyState({ title, description, icon: Icon = Inbox, action, className }: StateProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-2 px-5 py-9 text-center", className)}>
      <span className="mb-1 grid size-10 place-items-center rounded-lg border border-border bg-muted text-coffee">
        <Icon aria-hidden="true" className="size-[18px]" />
      </span>
      <p className="text-sm font-semibold text-foreground">{title}</p>
      {description && <p className="max-w-72 text-xs leading-relaxed text-muted-foreground">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({ title, description, icon: Icon = CircleAlert, action, className }: StateProps) {
  return (
    <div className={cn("flex items-start gap-3 rounded-lg border border-destructive/25 bg-destructive-surface px-4 py-3 text-destructive", className)}>
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 space-y-1 text-sm">
        <p role="alert" className="font-semibold">{title}</p>
        {description && <p className="text-xs leading-relaxed">{description}</p>}
        {action}
      </div>
    </div>
  );
}
