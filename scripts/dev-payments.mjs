// `pnpm dev:local` with Mercado Pago on, with TEST accounts only. Usage: `pnpm dev:payments`, with
// `node scripts/mp-tunnel.mjs` already running. The keys come from .env.mercadopago.local and are never printed.
import { existsSync, readFileSync } from "node:fs";

const ENV_FILE = ".env.mercadopago.local";
const URL_FILE = "node_modules/.cache/mp-tunnel-url";

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (!existsSync(ENV_FILE)) fail(`${ENV_FILE} is missing: run \`node scripts/mp-probe.mjs account\` first.`);
process.loadEnvFile(ENV_FILE);
const token = process.env.MP_TEST_ACCESS_TOKEN?.trim();
const secret = process.env.MP_TEST_WEBHOOK_SECRET?.trim();
if (!token) fail(`MP_TEST_ACCESS_TOKEN is empty in ${ENV_FILE}.`);
if (!secret) fail(`MP_TEST_WEBHOOK_SECRET is missing in ${ENV_FILE}: it is the secret signature of Webhooks, in Tus integraciones.`);
if (!existsSync(URL_FILE)) fail("The temporary address is closed: run `node scripts/mp-tunnel.mjs` first.");

const response = await fetch("https://api.mercadopago.com/users/me", { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20_000) });
if (!response.ok) fail(`Mercado Pago refused the token (${response.status}).`);
const { tags } = await response.json();
if (!Array.isArray(tags) || !tags.includes("test_user")) fail("This token is not of a test account. Nothing was started.");

process.env.MERCADO_PAGO_ACCESS_TOKEN = token;
process.env.MERCADO_PAGO_WEBHOOK_SECRET = secret;
process.env.MERCADO_PAGO_RETURN_ORIGIN = readFileSync(URL_FILE, "utf8").trim();
console.log("Mercado Pago is on, with a test account.");
await import("./dev-local.mjs");
