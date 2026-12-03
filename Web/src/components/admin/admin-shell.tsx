"use client";

import { ChevronDown, ChevronRight, LogOut, Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { logout } from "@/app/login/actions";
import { Brand } from "@/components/brand";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { EmployeeRole } from "@/lib/auth/employee";
import { cn } from "@/lib/utils";
import { visibleNavigation } from "./navigation";

type ShellEmployee = { fullName: string; role: EmployeeRole; roleLabel: string };

function AdminNavigation({ role, compact = false, onNavigate }: {
  role: EmployeeRole;
  compact?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  return (
    <nav aria-label="Điều hướng quản trị" className={cn("flex-1 space-y-4 overflow-y-auto px-3 py-4 [scrollbar-width:thin]", compact && "px-2")}>
      {visibleNavigation(role).map(({ label, items }) => (
        <div key={label} className="space-y-1">
          <p className={cn("px-2.5 pb-0.5 text-[0.64rem] font-semibold tracking-[0.09em] text-muted-foreground uppercase", compact && "sr-only")}>{label}</p>
          {items.map(({ href, label: itemLabel, icon: Icon }) => {
            const active = pathname === href || (href === "/admin" && pathname === "/admin/dashboard");
            const link = (
              <Link
                href={href}
                aria-label={itemLabel}
                aria-current={active ? "page" : undefined}
                onClick={onNavigate}
                className={cn(
                  "relative flex min-h-10 items-center gap-3 rounded-md px-2.5 py-1.5 text-[0.8125rem] font-medium text-muted-foreground hover:bg-muted hover:text-espresso",
                  active && "bg-accent font-semibold text-espresso before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-terracotta",
                  compact && "justify-center px-0",
                )}
              >
                <Icon aria-hidden="true" className={cn("size-[17px] shrink-0", active ? "text-terracotta" : "text-coffee")} strokeWidth={1.7} />
                {!compact && <span>{itemLabel}</span>}
              </Link>
            );

            return compact ? (
              <Tooltip key={href}>
                <TooltipTrigger asChild>{link}</TooltipTrigger>
                <TooltipContent side="right">{itemLabel}</TooltipContent>
              </Tooltip>
            ) : <div key={href}>{link}</div>;
          })}
        </div>
      ))}
    </nav>
  );
}

function AccountMenu({ employee }: { employee: ShellEmployee }) {
  const initials = employee.fullName.trim().split(/\s+/u).slice(-2).map((word) => Array.from(word)[0]).join("").toLocaleUpperCase("vi");

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" aria-label="Menu tài khoản" className="h-11 gap-2 px-1.5 sm:px-2">
          <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-xs font-bold text-espresso">{initials}</span>
          <span className="hidden max-w-44 min-w-0 text-left leading-tight sm:block">
            <span className="block truncate text-xs font-semibold text-foreground">{employee.fullName}</span>
            <span className="mt-1 block truncate text-[0.64rem] text-muted-foreground">{employee.roleLabel}</span>
          </span>
          <ChevronDown aria-hidden="true" className="size-3.5 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="grid gap-2 whitespace-normal wrap-break-word">
          {employee.fullName}
          <Badge variant="secondary" className="w-fit max-w-full whitespace-normal">{employee.roleLabel}</Badge>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <form action={logout}>
          <DropdownMenuItem asChild onSelect={(event) => event.preventDefault()}>
            <button type="submit" className="min-h-10 w-full">
              <LogOut aria-hidden="true" />
              Đăng xuất
            </button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AdminShell({ employee, children }: { employee: ShellEmployee; children: ReactNode }) {
  const pathname = usePathname();
  const [compact, setCompact] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const current = visibleNavigation(employee.role).flatMap(({ items }) => items).find(({ href }) => href === pathname);
  const atHome = pathname === "/admin" || pathname === "/admin/dashboard";

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeDrawer = (event: MediaQueryListEvent) => {
      if (event.matches) setDrawerOpen(false);
    };
    desktop.addEventListener("change", closeDrawer);
    return () => desktop.removeEventListener("change", closeDrawer);
  }, []);

  return (
    <TooltipProvider delayDuration={250}>
      <div className="flex min-h-dvh bg-background">
        <a href="#admin-content" className="sr-only z-60 rounded-md bg-card px-4 py-3 focus:not-sr-only focus:absolute focus:top-3 focus:left-3">Đến nội dung</a>
        <aside className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border bg-card lg:flex",
          compact ? "w-[4.25rem]" : "w-[14rem] xl:w-[15rem]",
        )}>
          <div className={cn("flex h-16 shrink-0 items-center border-b border-border px-4", compact && "justify-center px-0")}>
            <Brand href="/admin" compact={compact} />
          </div>
          <AdminNavigation role={employee.role} compact={compact} />
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-card px-4 lg:px-7">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="icon" className="size-11 shrink-0 lg:hidden" aria-label="Mở điều hướng">
                    <Menu aria-hidden="true" className="size-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="w-[min(20rem,calc(100vw-2rem))] gap-0 bg-card">
                  <div className="flex h-16 items-center border-b border-border px-4">
                    <SheetTitle className="sr-only">Điều hướng quản trị</SheetTitle>
                    <SheetDescription className="sr-only">Các phân hệ theo vai trò của bạn</SheetDescription>
                    <Brand href="/admin" />
                  </div>
                  <AdminNavigation role={employee.role} onNavigate={() => setDrawerOpen(false)} />
                </SheetContent>
              </Sheet>
              <Button
                variant="ghost"
                size="icon"
                className="hidden shrink-0 lg:inline-flex"
                aria-label={compact ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng"}
                aria-expanded={!compact}
                onClick={() => setCompact((value) => !value)}
              >
                {compact ? <PanelLeftOpen aria-hidden="true" /> : <PanelLeftClose aria-hidden="true" />}
              </Button>
              <nav aria-label="Đường dẫn" className="min-w-0">
                <ol className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground sm:text-sm">
                  {atHome ? <li aria-current="page" className="truncate font-semibold text-foreground">Tổng quan</li> : (
                    <>
                      <li className="hidden shrink-0 sm:block"><Link href="/admin" className="rounded-sm hover:text-espresso hover:underline">Tổng quan</Link></li>
                      <li aria-hidden="true" className="hidden sm:block"><ChevronRight className="size-3.5" /></li>
                      <li aria-current="page" className="truncate font-semibold text-foreground">{current?.label ?? "Quản trị"}</li>
                    </>
                  )}
                </ol>
              </nav>
            </div>
            <AccountMenu employee={employee} />
          </header>
          <main id="admin-content" tabIndex={-1} className="mx-auto w-full max-w-[92rem] px-4 py-6 outline-none sm:px-6 lg:px-7 lg:py-7">
            {children}
          </main>
        </div>
      </div>
    </TooltipProvider>
  );
}
