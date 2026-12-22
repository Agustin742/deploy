// Tries the Mercado Pago API with TEST accounts only. It refuses to run with a real seller account.
//   node scripts/mp-probe.mjs account            checks the token
//   node scripts/mp-probe.mjs subscription       creates a pending monthly subscription with a free week
//   node scripts/mp-probe.mjs daily              creates a subscription charged every day, without free days
//   node scripts/mp-probe.mjs payment            creates a one-time payment (Checkout Pro, up to 3 instalments)
//   node scripts/mp-probe.mjs show <id>          reads a subscription back
//   node scripts/mp-probe.mjs cancel <id>        cancels a subscription (it cannot be undone)
//   node scripts/mp-probe.mjs paid <reference>   reads the payments of an external_reference
// Keys live in .env.mercadopago.local (ignored by git). The token is never printed.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const ENV_FILE = ".env.mercadopago.local";
const API = "https://api.mercadopago.com";
const RETURN_URL = "https://somosdeploy.com/empleo";

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (!existsSync(ENV_FILE)) {
  writeFileSync(ENV_FILE, "# Access Token of the TEST SELLER account\nMP_TEST_ACCESS_TOKEN=\n# Email of the TEST BUYER account\nMP_TEST_BUYER_EMAIL=\n");
  fail(`Created ${ENV_FILE}. Fill in both values and run this again.`);
}
process.loadEnvFile(ENV_FILE);
const token = process.env.MP_TEST_ACCESS_TOKEN?.trim();
const buyer = process.env.MP_TEST_BUYER_EMAIL?.trim();
if (!token) fail(`MP_TEST_ACCESS_TOKEN is empty in ${ENV_FILE}. What each line has (values hidden):\n${describeLines()}`);

/** What each line of the keys file holds, without any value, to find a misplaced token. */
function describeLines() {
  return readFileSync(ENV_FILE, "utf8")
    .split(/\r?\n/)
    .map((line, i) => {
      const text = line.trim();
      const [, name, value] = /^(MP_TEST_[A-Z_]+)\s*=(.*)$/.exec(text) ?? [];
      const what = !text
        ? "blank"
        : name
          ? `${name}: ${value.trim() ? `has a value of ${value.trim().length} characters` : "EMPTY"}`
          : text.startsWith("#")
            ? `comment of ${text.length} characters (ignored)`
            : `loose text of ${text.length} characters, not next to any "="`;
      return `  line ${i + 1}: ${what}`;
    })
    .join("\n");
}

async function call(method, path, body) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "X-Idempotency-Key": crypto.randomUUID() },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data };
}

const pick = (data, keys) => Object.fromEntries(keys.filter((k) => data[k] !== undefined).map((k) => [k, data[k]]));

/** Every command goes through here first, so nothing is ever created in a real account. */
async function requireTestSeller() {
  const me = await call("GET", "/users/me");
  if (!me.ok) fail(`The token was refused (${me.status}): ${me.data.message ?? "no message"}`);
  const isTest = Array.isArray(me.data.tags) && me.data.tags.includes("test_user");
  console.log("Seller:", { country: me.data.site_id, testAccount: isTest });
  if (!isTest) fail("This is NOT a test account. Nothing was created. Use the token of the test seller.");
}

function report(label, result, keys) {
  console.log(`${label}: HTTP ${result.status}`, result.ok ? pick(result.data, keys) : { message: result.data.message, cause: result.data.cause });
}

const subscription = (backUrl) => ({
  reason: "Somos Deploy sin coach (prueba)",
  external_reference: `probe-${crypto.randomUUID()}`,
  payer_email: buyer,
  back_url: backUrl,
  status: "pending",
  auto_recurring: {
    frequency: 1,
    frequency_type: "months",
    transaction_amount: 25000,
    currency_id: "ARS",
    free_trial: { frequency: 7, frequency_type: "days" },
  },
});
const SUBSCRIPTION_KEYS = ["id", "status", "external_reference", "next_payment_date", "auto_recurring", "init_point"];

const commands = {
  account: async () => {},
  subscription: async () => {
    if (!buyer) fail(`MP_TEST_BUYER_EMAIL is empty in ${ENV_FILE}.`);
    report("Subscription", await call("POST", "/preapproval", subscription(RETURN_URL)), SUBSCRIPTION_KEYS);
    report("Same, returning to localhost", await call("POST", "/preapproval", subscription("http://localhost:3000/empleo")), ["id", "status"]);
  },
  daily: async () => {
    if (!buyer) fail(`MP_TEST_BUYER_EMAIL is empty in ${ENV_FILE}.`);
    const body = {
      ...subscription(RETURN_URL),
      reason: "Somos Deploy diaria (prueba)",
      auto_recurring: { frequency: 1, frequency_type: "days", transaction_amount: 1000, currency_id: "ARS" },
    };
    report("Daily subscription", await call("POST", "/preapproval", body), SUBSCRIPTION_KEYS);
  },
  payment: async () => {
    const result = await call("POST", "/checkout/preferences", {
      items: [{ id: "training", title: "Capacitación (prueba)", quantity: 1, unit_price: 350000, currency_id: "ARS" }],
      external_reference: `probe-${crypto.randomUUID()}`,
      payment_methods: { installments: 3 },
      back_urls: { success: RETURN_URL, pending: RETURN_URL, failure: RETURN_URL },
    });
    report("One-time payment", result, ["id", "external_reference", "init_point"]);
  },
  show: async (id) => {
    if (!/^[\w-]+$/.test(id ?? "")) fail("Usage: node scripts/mp-probe.mjs show <id>");
    report("Subscription", await call("GET", `/preapproval/${id}`), [...SUBSCRIPTION_KEYS, "summarized", "payment_method_id"]);
  },
  cancel: async (id) => {
    if (!/^[\w-]+$/.test(id ?? "")) fail("Usage: node scripts/mp-probe.mjs cancel <id>");
    report("Cancelled", await call("PUT", `/preapproval/${id}`, { status: "cancelled" }), ["id", "status", "next_payment_date", "last_modified"]);
  },
  paid: async (reference) => {
    if (!/^[\w-]+$/.test(reference ?? "")) fail("Usage: node scripts/mp-probe.mjs paid <external_reference>");
    const result = await call("GET", `/v1/payments/search?external_reference=${reference}`);
    if (!result.ok) return report("Payments", result, []);
    const payments = result.data.results ?? [];
    console.log(`Payments: ${payments.length}`);
    for (const payment of payments) {
      console.log({
        ...pick(payment, ["id", "status", "status_detail", "external_reference", "transaction_amount", "currency_id", "installments", "operation_type", "date_created", "date_approved", "money_release_date"]),
        subscription: payment.point_of_interaction?.transaction_data?.subscription_id ?? payment.metadata?.preapproval_id,
        received: payment.transaction_details?.net_received_amount,
        fees: payment.fee_details?.map((fee) => pick(fee, ["type", "amount", "fee_payer"])),
      });
    }
  },
};

const [name = "account", argument] = process.argv.slice(2);
if (!Object.hasOwn(commands, name)) fail(`Unknown command "${name}". Use: ${Object.keys(commands).join(", ")}.`);
await requireTestSeller();
await commands[name](argument);
