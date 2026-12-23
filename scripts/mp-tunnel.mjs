// Temporary public address for trying Mercado Pago on this machine, through pinggy.io. Only for tests.
// The address lasts 60 minutes. On the way back from paying, the service shows a notice page first.
//   node scripts/mp-tunnel.mjs      then, in another terminal, `pnpm dev:payments`
// Only the payment notice gets through to the local app. The pages people come back to after paying are
// sent to localhost, so nobody else can see the local app. Closing this script closes the address.
import { spawn } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer, request } from "node:http";

const APP_PORT = 3000;
const GATE_PORT = 3100;
const NOTICE_PATH = "/api/mercado-pago/avisos";
const RETURN_PATHS = ["/empleo/gracias", "/app"];
const URL_DIR = "node_modules/.cache";
const URL_FILE = `${URL_DIR}/mp-tunnel-url`;
/** An anonymous connection: no key, agent or setting of this machine is offered or saved. */
const SSH = [
  "-F", "none",
  "-p", "443",
  "-o", "IdentityAgent=none",
  "-o", "IdentityFile=none",
  "-o", "IdentitiesOnly=yes",
  "-o", "PreferredAuthentications=none,keyboard-interactive",
  "-o", `UserKnownHostsFile=${URL_DIR}/mp-tunnel-hosts`,
  "-o", "StrictHostKeyChecking=accept-new",
  "-o", "ExitOnForwardFailure=yes",
  "-o", "ServerAliveInterval=30",
  "-T",
  "-R", `0:127.0.0.1:${GATE_PORT}`,
  "a.pinggy.io",
];

const gate = createServer((incoming, outgoing) => {
  const { pathname, search } = new URL(incoming.url, "http://gate");
  if (incoming.method === "GET" && RETURN_PATHS.includes(pathname)) {
    outgoing.writeHead(302, { Location: `http://localhost:${APP_PORT}${pathname}${search}` }).end();
    return;
  }
  if (incoming.method !== "POST" || pathname !== NOTICE_PATH) {
    outgoing.writeHead(404).end();
    return;
  }
  const forwarded = request(
    { host: "127.0.0.1", port: APP_PORT, method: "POST", path: `${pathname}${search}`, headers: { ...incoming.headers, host: `localhost:${APP_PORT}` } },
    (answer) => {
      console.log(`${new Date().toLocaleTimeString()} notice ${new URLSearchParams(search).get("type") ?? "?"} -> ${answer.statusCode}`);
      outgoing.writeHead(answer.statusCode ?? 502);
      answer.pipe(outgoing);
    },
  );
  forwarded.on("error", () => {
    console.log("notice -> the local app is not running");
    if (!outgoing.headersSent) outgoing.writeHead(502);
    outgoing.end();
  });
  incoming.pipe(forwarded);
});

gate.listen(GATE_PORT, "127.0.0.1", () => {
  mkdirSync(URL_DIR, { recursive: true });
  const tunnel = spawn("ssh", SSH, { stdio: ["ignore", "pipe", "pipe"] });
  let current = null;
  const read = (chunk) => {
    const host = /https:\/\/([a-z0-9-]+\.free\.pinggy\.net)/.exec(String(chunk))?.[1];
    const url = host && `https://${host}`;
    if (!url || url === current) return;
    // The service can give the same connection another address, and then the old one stops working.
    if (current) console.log("THE ADDRESS CHANGED: set the new one in Webhooks and start `pnpm dev:payments` again.");
    current = url;
    writeFileSync(URL_FILE, url);
    console.log(`${new Date().toLocaleTimeString()} address of the notices: ${url}${NOTICE_PATH}`);
  };
  tunnel.stdout.on("data", read);
  tunnel.stderr.on("data", read);
  const close = () => {
    rmSync(URL_FILE, { force: true });
    tunnel.kill();
  };
  process.on("SIGINT", close);
  process.on("SIGTERM", close);
  tunnel.on("exit", (code) => {
    rmSync(URL_FILE, { force: true });
    console.log(`The address was closed (${code}).`);
    process.exit(code ?? 1);
  });
});
