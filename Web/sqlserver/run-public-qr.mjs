import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createServer as createProbe } from "node:net";
import { resolve } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { setTimeout as wait } from "node:timers/promises";
import { createPublicGateway, validatePublicOrigin } from "./public-gateway.mjs";

const web = fileURLToPath(new URL("../", import.meta.url));
const { values } = parseArgs({ options: {
  port: { type: "string", default: "3100" },
  "gateway-port": { type: "string", default: "3110" },
  origin: { type: "string" },
  cloudflared: { type: "string" },
} });

function tcpPort(value) {
  const port = Number(value);
  if (!/^\d+$/.test(value) || !Number.isInteger(port) || port < 1024 || port > 65535)
    throw new Error("Cổng web cần là số nguyên từ 1024 đến 65535.");
  return port;
}

function listen(server, port) {
  return new Promise((resolveListen, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => {
      server.off("error", reject);
      resolveListen();
    });
  });
}

async function requireFreePort(port) {
  const probe = createProbe();
  try {
    await listen(probe, port);
  } catch (error) {
    if (error.code === "EADDRINUSE") throw new Error(`Cổng ${port} đang được sử dụng.`);
    throw error;
  } finally {
    if (probe.listening) await new Promise((resolveClose) => probe.close(resolveClose));
  }
}

function quickOrigin(tunnel) {
  return new Promise((resolveOrigin, reject) => {
    const reader = createInterface({ input: tunnel.stderr });
    const deadline = setTimeout(() => reject(new Error("Cloudflare chưa cấp địa chỉ HTTPS trong 60 giây.")), 60_000);
    const clear = () => clearTimeout(deadline);
    tunnel.once("error", (error) => { clear(); reject(error); });
    tunnel.once("exit", (code) => {
      clear();
      reject(new Error(`Cloudflare Tunnel dừng trước khi sẵn sàng (mã ${code}).`));
    });
    reader.on("line", (line) => {
      console.error(line);
      const url = line.match(/https:\/\/[a-z0-9]+(?:-[a-z0-9]+)+\.trycloudflare\.com\b/i)?.[0];
      if (url) { clear(); resolveOrigin(validatePublicOrigin(url)); }
    });
  });
}

async function waitForWeb(port) {
  for (let attempt = 0; attempt < 35; attempt++) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/menu`, { signal: AbortSignal.timeout(2_000) });
      if (response.ok) { await response.body?.cancel(); return; }
      await response.body?.cancel();
    } catch { /* The web process is still starting. */ }
    await wait(1_000);
  }
  throw new Error("Web chưa đọc được thực đơn từ SQL Server.");
}

const children = [];
let gateway;
let stopping = false;
function stop(exitCode) {
  if (stopping) return;
  stopping = true;
  process.exitCode = exitCode;
  if (gateway?.listening) {
    gateway.close();
    gateway.closeAllConnections();
  }
  for (const child of children) if (child.exitCode === null) child.kill();
}
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));

function startChild(command, args, options) {
  const child = spawn(command, args, { cwd: web, windowsHide: true, ...options });
  children.push(child);
  child.on("error", (error) => {
    if (!stopping) { console.error(error.message); stop(1); }
  });
  child.on("exit", (code) => {
    if (!stopping) { console.error(`Tiến trình web hoặc tunnel đã dừng (mã ${code}).`); stop(1); }
  });
  return child;
}

try {
  const port = tcpPort(values.port);
  const gatewayPort = tcpPort(values["gateway-port"]);
  if (port === gatewayPort) throw new Error("Cổng WinForms và cổng chuyển tiếp khách cần khác nhau.");
  if (!existsSync(resolve(web, ".next", "BUILD_ID"))) throw new Error("Hãy chạy npm.cmd run build trong thư mục Web.");
  await Promise.all([requireFreePort(port), requireFreePort(gatewayPort)]);

  const localTunnel = resolve(web, ".sqlserver-logs", "cloudflared.exe");
  const tunnelCommand = values.cloudflared ?? process.env.HIEN_CLOUDFLARED
    ?? (existsSync(localTunnel) ? localTunnel : "cloudflared");
  const origin = values.origin ? validatePublicOrigin(values.origin)
    : await quickOrigin(startChild(tunnelCommand,
      ["tunnel", "--no-autoupdate", "--protocol", "http2", "--url", `http://127.0.0.1:${gatewayPort}`],
      { stdio: ["ignore", "ignore", "pipe"] }));
  if (!stopping) {
    startChild(process.execPath,
      [resolve(web, "node_modules", "next", "dist", "bin", "next"), "start", "--hostname", "127.0.0.1", "--port", String(port)],
      { stdio: ["ignore", "inherit", "inherit"],
        env: { ...process.env, HIEN_SQLSERVER: "1", HIEN_QR_PUBLIC_ORIGIN: origin.origin } });
    await waitForWeb(port);
  }

  if (!stopping) {
    gateway = createPublicGateway(origin, port);
    await listen(gateway, gatewayPort);
    console.log(`PUBLIC_QR_URL=${origin.origin}`);
  }
} catch (error) {
  console.error(error.message);
  stop(1);
}
