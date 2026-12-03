"use client";

import { useActionState } from "react";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorState } from "@/components/ui/state";
import { login } from "./actions";

export function LoginForm() {
  const [error, action, pending] = useActionState(login, null);

  return (
    <form action={action} className="mt-6 space-y-4 sm:mt-8">
      <div className="space-y-2">
        <label className="block text-sm font-semibold text-espresso" htmlFor="email">Email công việc</label>
        <Input className="h-12 bg-card" id="email" name="email" type="email" autoComplete="username" maxLength={254} required />
      </div>
      <div className="space-y-2">
        <label className="block text-sm font-semibold text-espresso" htmlFor="password">Mật khẩu</label>
        <Input className="h-12 bg-card" id="password" name="password" type="password" autoComplete="current-password" maxLength={1024} required />
      </div>
      {error && <ErrorState title={error} />}
      <Button type="submit" className="h-12 w-full justify-between px-5 font-semibold" disabled={pending}>
        {pending ? "Đang đăng nhập…" : "Đăng nhập"}
        {pending ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : <ArrowRight aria-hidden="true" />}
      </Button>
    </form>
  );
}
