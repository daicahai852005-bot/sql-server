import type { Page, WebSocketRoute } from "@playwright/test";

type Join = { socket: WebSocketRoute; topic: string; join: string };
export async function mockFeed(page: Page) {
  const joins: Join[] = [];
  const tokens = new Set<string>();
  let left = 0;
  await page.routeWebSocket("**/realtime/v1/websocket*", (socket) => {
    socket.onClose(() => { left++; });
    socket.onMessage((frame) => {
      const [join, ref, topic, event, payload] = JSON.parse(String(frame));
      if (payload?.access_token) tokens.add(payload.access_token);
      if (event === "phx_join") {
        joins.push({ socket, topic, join });
        socket.send(JSON.stringify([join, ref, topic, "phx_reply", { status: "ok",
          response: { postgres_changes: [{ id: 7, ...payload.config.postgres_changes[0] }] } }]));
      } else if (event === "heartbeat" || event === "phx_leave") {
        if (event === "phx_leave") left++;
        socket.send(JSON.stringify([join, ref, topic, "phx_reply", { status: "ok", response: {} }]));
      }
    });
  });
  return {
    joins, tokens, closedCount: () => left,
    emit(revision: number) {
      const { socket, topic, join } = joins.at(-1)!;
      socket.send(JSON.stringify([join, null, topic, "postgres_changes", {
        ids: [7], data: {
          schema: "public", table: "order_feed", type: "UPDATE", commit_timestamp: new Date().toISOString(),
          columns: [{ name: "revision", type: "int8" }], record: { revision }, old_record: { id: true }, errors: null,
        },
      }]));
    },
  };
}
