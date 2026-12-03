import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Brand } from "@/components/brand";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Đăng nhập nhân viên | Coffee Management System" };

type LoginParams = { logout?: string };

async function LogoutNotice({ searchParams }: { searchParams: Promise<LoginParams> }) {
  const { logout } = await searchParams;
  if (logout !== "local") return null;

  return (
    <p role="status" className="mt-5 rounded-md bg-warning-surface px-4 py-3 text-sm text-warning">
      Phiên trên trình duyệt đã kết thúc. Chưa xác nhận được việc thu hồi phiên trên máy chủ.
    </p>
  );
}

export default function LoginPage({ searchParams }: { searchParams: Promise<LoginParams> }) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden min-h-dvh overflow-hidden bg-espresso lg:block">
        <picture className="absolute inset-0">
          <source media="(max-width: 1023px)" srcSet="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" />
          <Image src="/images/hien/coffee-hero.webp" alt="" fill loading="eager" sizes="52vw" className="object-cover object-[56%_50%]" />
        </picture>
        <div className="absolute top-8 left-9 rounded-lg bg-espresso px-3 py-1.5">
          <Brand light />
        </div>
      </div>
      <div className="flex flex-col bg-background px-5 py-5 sm:px-10 lg:px-12 lg:py-8">
        <div className="flex items-center justify-between gap-3">
          <div className="lg:hidden"><Brand /></div>
          <Link href="/" className="inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-medium text-coffee hover:underline">
            <ArrowLeft aria-hidden="true" className="size-4" /> Trang chủ
          </Link>
        </div>
        <section className="mx-auto flex w-full max-w-[27rem] flex-1 flex-col justify-center py-10 sm:py-14">
          <h1 className="font-display text-[2.15rem] leading-tight font-semibold text-espresso sm:text-[2.7rem]">Đăng nhập nhân viên</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Sử dụng tài khoản do quản trị viên cấp.</p>
          <Suspense><LogoutNotice searchParams={searchParams} /></Suspense>
          <LoginForm />
        </section>
      </div>
    </main>
  );
}
