"use client";

import { createClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import type { EmployeeRole } from "@/lib/auth/employee";
import type { FeedEndpoint } from "@/lib/ordering/employee-model";
import { fetchOrderJson } from "@/lib/ordering/http";

export type FeedStatus = "Đã kết nối" | "Đang kết nối lại" | "Mất kết nối";

export function useOrderFeed(employeeId: string, role: EmployeeRole, endpoint: FeedEndpoint | undefined,
  refresh: () => void, denied: () => void, enabled: boolean) {
  const [status, setStatus] = useState<FeedStatus>("Đang kết nối lại");
  const { url, key } = endpoint ?? {};
  useEffect(() => {
    if (!enabled || !url || !key) return;
    const controller = new AbortController();
    let revision = BigInt(-1);
    let burst: number | undefined;
    let request: Promise<string | null> | undefined;
    let authenticated = false;
    let subscribed = false;

    function sessionToken() {
      request ??= (async () => {
        const { response, body: { data } } = await fetchOrderJson<{ token: string; employeeId: string; role: EmployeeRole }>(
          "/api/admin/orders/realtime", { signal: controller.signal });
        if (response.status === 401 || response.status === 403) {
          denied();
          return null;
        }
        if (!response.ok || !data) throw new Error("Unavailable");
        if (data.employeeId !== employeeId || data.role !== role) {
          denied();
          return null;
        }
        authenticated = true;
        if (subscribed && !controller.signal.aborted) setStatus("Đã kết nối");
        return data.token;
      })().catch(() => {
        authenticated = false;
        if (!controller.signal.aborted) setStatus("Mất kết nối");
        return null;
      }).finally(() => { request = undefined; });
      return request;
    }

    const client = createClient(url, key, {
      // Supabase Realtime calls this on connect and on heartbeat. The JWT
      // stays in memory and the refresh cookie stays HttpOnly.
      accessToken: sessionToken,
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const channel = client.channel("employee-order-feed")
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "order_feed" }, ({ new: row }) => {
        if (controller.signal.aborted || !/^\d+$/.test(String(row.revision))) return;
        const next = BigInt(row.revision);
        if (next <= revision) return;
        revision = next;
        burst ??= window.setTimeout(() => {
          burst = undefined;
          refresh();
        }, 180);
      });

    void sessionToken().then(async (token) => {
      if (controller.signal.aborted) return;
      if (token) await client.realtime.setAuth(token);
      if (controller.signal.aborted) return;
      channel.subscribe((state) => {
        if (controller.signal.aborted) return;
        subscribed = state === "SUBSCRIBED";
        if (subscribed) {
          setStatus(authenticated ? "Đã kết nối" : "Mất kết nối");
          refresh();
        } else {
          setStatus(state === "CHANNEL_ERROR" ? "Đang kết nối lại" : "Mất kết nối");
        }
      });
    }).catch(() => {
      if (!controller.signal.aborted) setStatus("Mất kết nối");
    });

    function offline() { setStatus("Mất kết nối"); }
    function online() { setStatus("Đang kết nối lại"); refresh(); void sessionToken(); }
    const poll = window.setInterval(refresh, 12_000);
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    window.addEventListener("focus", refresh);
    return () => {
      controller.abort();
      window.clearTimeout(burst);
      window.clearInterval(poll);
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
      window.removeEventListener("focus", refresh);
      void client.removeChannel(channel);
      client.realtime.disconnect();
    };
  }, [employeeId, role, url, key, refresh, denied, enabled]);
  return enabled && endpoint ? status : "Mất kết nối";
}
