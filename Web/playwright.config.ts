import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  workers: 1,
  use: {
    baseURL: "http://localhost:3113",
    channel: process.env.PLAYWRIGHT_CHANNEL,
  },
  webServer: {
    command: "npm run start -- --hostname localhost --port 3113",
    url: "http://localhost:3113",
    reuseExistingServer: false,
    env: {
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54391",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "phase3-fixture-publishable-key",
      NEXT_PUBLIC_APP_URL: "https://hien.example.test",
      SUPABASE_SECRET_KEY: "phase6-fixture-secret-key",
    },
  },
});
