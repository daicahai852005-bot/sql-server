import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource/be-vietnam-pro/latin-400.css";
import "@fontsource/be-vietnam-pro/latin-500.css";
import "@fontsource/be-vietnam-pro/latin-600.css";
import "@fontsource/be-vietnam-pro/latin-700.css";
import "@fontsource/be-vietnam-pro/vietnamese-400.css";
import "@fontsource/be-vietnam-pro/vietnamese-500.css";
import "@fontsource/be-vietnam-pro/vietnamese-600.css";
import "@fontsource/be-vietnam-pro/vietnamese-700.css";
import "@fontsource-variable/playfair-display/wght.css";
import { Toaster } from "@/components/ui/toaster";
import "./globals.css";

// Run before hydration: a missing bootstrap chunk cannot be handled by a React error boundary.
const recoverMenu = `(() => {
  if (location.pathname !== "/menu" || new URLSearchParams(location.search).has("table")) return;
  let interacted = false;
  let ready = false;
  const stop = () => { interacted = true; };
  const hint = document.createElement("a");
  hint.href = "/menu";
  hint.textContent = "Thực đơn tải chậm. Bấm để tải lại";
  hint.style.cssText = "display:block;text-align:center;padding:12px;background:#f4e6d6;color:#432c24";
  setTimeout(() => {
    if (!ready && !interacted && location.pathname === "/menu") document.body?.prepend(hint);
  }, 15000);
  addEventListener("bien:menu-ready", () => { ready = true; hint.remove(); }, { once: true });
  for (const event of ["pointerdown", "keydown", "pagehide"]) addEventListener(event, stop, { once: true });
  addEventListener("error", (event) => {
    const element = event.target;
    if (interacted || ready || location.pathname !== "/menu") return;
    const src = element instanceof HTMLScriptElement ? element.src :
      element instanceof HTMLLinkElement && element.rel === "preload" && element.as === "script" ? element.href : null;
    if (!src) return;
    const url = new URL(src, location.href);
    if (url.origin !== location.origin || !url.pathname.startsWith("/_next/static/")) return;
    try {
      const key = "bien:menu:retry";
      if (Date.now() - Number(sessionStorage.getItem(key)) < 60000) return;
      sessionStorage.setItem(key, String(Date.now()));
      setTimeout(() => { if (!ready && !interacted && location.pathname === "/menu") location.reload(); }, 750);
    } catch { /* Storage unavailable: do not risk a reload loop. */ }
  }, true);
})();`;

export const metadata: Metadata = {
  title: "Biển Cà Phê",
  description: "Hệ thống quản lý bán hàng quán cà phê và nghiệp vụ kế toán.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <head><script dangerouslySetInnerHTML={{ __html: recoverMenu }} /></head>
      <body>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
