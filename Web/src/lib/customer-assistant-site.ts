import "server-only";

const customerOrigin = new URL("https://hen-ca-phe-order.vercel.app");

export function customerAssistantOrigin(host: string | null) {
  return host === customerOrigin.host && process.env.HIEN_QR_PUBLIC_ORIGIN === customerOrigin.origin
    ? customerOrigin.origin : null;
}
