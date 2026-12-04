import "server-only";
import { PayOS } from "@payos/node";
import { sqlServerMode } from "./db";

export function payOsClient() {
  const { PAYOS_CLIENT_ID: clientId, PAYOS_API_KEY: apiKey, PAYOS_CHECKSUM_KEY: checksumKey } = process.env;
  return sqlServerMode && clientId && apiKey && checksumKey
    ? new PayOS({ clientId, apiKey, checksumKey, timeout: 4_000, maxRetries: 0, logLevel: "off" })
    : null;
}

export function payOsOrderOrigin() {
  const value = process.env.HIEN_QR_PUBLIC_ORIGIN;
  const origin = value && URL.canParse(value) ? new URL(value) : null;
  return origin?.protocol === "https:" && !origin.username && !origin.password &&
    origin.pathname === "/" && !origin.search && !origin.hash ? origin.origin : null;
}

export function payOsEnabled() {
  return process.env.PAYOS_ENABLED === "1" && payOsClient() !== null && payOsOrderOrigin() !== null;
}
