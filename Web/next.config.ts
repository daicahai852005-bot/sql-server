import type { NextConfig } from "next";
import { isIPv4 } from "node:net";

// Trust only the configured QR host for dev assets and the HMR websocket.
const configuredUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
const appUrl = URL.canParse(configuredUrl) ? new URL(configuredUrl) : null;
const lanHost = appUrl?.protocol === "http:" && isIPv4(appUrl.hostname)
  && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(appUrl.hostname) ? appUrl.hostname : null;

const nextConfig: NextConfig = {
  // Keep the project's hand-written AGENTS.md as the development rules.
  agentRules: false,
  allowedDevOrigins: lanHost ? [lanHost] : [],
  serverExternalPackages: ["mssql", "msnodesqlv8"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
