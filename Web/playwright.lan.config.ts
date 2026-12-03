import { defineConfig } from "@playwright/test";
import { isIPv4 } from "node:net";

const host = process.env.PLAYWRIGHT_LAN_HOST ?? "";
if (!isIPv4(host) || host.startsWith("127.") || host === "0.0.0.0") {
  throw new Error("Set PLAYWRIGHT_LAN_HOST to the test machine's non-loopback LAN IPv4 address.");
}
const port = Number(process.env.PLAYWRIGHT_LAN_PORT ?? 3114);
if (!Number.isInteger(port) || port < 1024 || port > 65535) {
  throw new Error("Set PLAYWRIGHT_LAN_PORT to an unused TCP port between 1024 and 65535.");
}
const baseURL = `http://${host}:${port}`;

export default defineConfig({
  testDir: "./tests/lan",
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  use: { baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
  projects: [
    { name: "chromium", use: { browserName: "chromium", channel: process.env.PLAYWRIGHT_CHANNEL } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
  webServer: {
    command: `npm run dev -- --hostname 0.0.0.0 --port ${port}`,
    url: baseURL + "/favicon.ico",
    reuseExistingServer: false,
    env: {
      NEXT_PUBLIC_APP_URL: baseURL,
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54391",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "phase3-fixture-publishable-key",
      SUPABASE_SECRET_KEY: "phase6-fixture-secret-key",
    },
  },
});
