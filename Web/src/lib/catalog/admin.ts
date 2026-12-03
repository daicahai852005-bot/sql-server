import "server-only";
import { isIP } from "node:net";

export function qrDestination() {
  const { NEXT_PUBLIC_APP_URL: appUrl } = process.env;
  try {
    const url = new URL(appUrl ?? "");
    const host = url.hostname.replace(/\.$/, "");
    if (url.username || url.password || url.search || url.hash || url.pathname !== "/"
      || host === "localhost" || host.endsWith(".localhost") || host === "0.0.0.0"
      || host.startsWith("127.") || host === "[::1]" || host === "[::]") return null;
    const lan = isIP(host) === 4 && /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(host);
    return url.protocol === "https:" || (process.env.NODE_ENV === "development" && url.protocol === "http:" && lan)
      ? url
      : null;
  } catch {
    return null;
  }
}
