import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const receivePayment = vi.hoisted(() => vi.fn());
vi.mock("@/features/payments/infrastructure/payment-service", () => ({ receivePayment }));
vi.mock("@/shared/db/get-db", () => ({ getDb: () => ({}) }));

const receiveSubscription = vi.hoisted(() => vi.fn());
vi.mock("@/features/payments/infrastructure/subscription-service", () => ({ receiveSubscription }));

import { readNotices, resetNotices } from "@/features/payments/infrastructure/notice-status";
import { POST } from "./route";

const secret = "s".repeat(64);
const send = (id = "123", type = "payment", key = secret) => {
  const hash = createHmac("sha256", key).update(`id:${id};request-id:r;ts:1;`).digest("hex");
  return POST(new Request(`https://x.com/api/mercado-pago/avisos?data.id=${id}&type=${type}`, { method: "POST", headers: { "x-request-id": "r", "x-signature": `ts=1,v1=${hash}` } }));
};

describe("Mercado Pago notices", () => {
  beforeEach(() => {
    resetNotices();
    vi.stubEnv("MERCADO_PAGO_ACCESS_TOKEN", "token");
    vi.stubEnv("MERCADO_PAGO_WEBHOOK_SECRET", secret);
    receivePayment.mockReset().mockResolvedValue("approved");
    receiveSubscription.mockReset().mockResolvedValue(undefined);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("looks at the payment of a signed notice", async () => {
    expect((await send()).status).toBe(200);
    expect(receivePayment).toHaveBeenCalledWith(expect.anything(), "123");
  });

  it("refuses a notice signed by someone else, and all of them without keys", async () => {
    expect((await send("123", "payment", "other")).status).toBe(401);
    vi.stubEnv("MERCADO_PAGO_ACCESS_TOKEN", "");
    expect((await send()).status).toBe(401);
    vi.stubEnv("MERCADO_PAGO_ACCESS_TOKEN", "token");
    vi.stubEnv("MERCADO_PAGO_WEBHOOK_SECRET", "");
    expect((await send()).status).toBe(401);
    expect(receivePayment).not.toHaveBeenCalled();
  });

  it("looks at the subscription of its notice", async () => {
    expect((await send("258e1636072d", "subscription_preapproval")).status).toBe(200);
    expect(receiveSubscription).toHaveBeenCalledWith(expect.anything(), "258e1636072d");
    expect(receivePayment).not.toHaveBeenCalled();
  });

  it("accepts and ignores other kinds of notice", async () => {
    expect((await send("123", "subscription_authorized_payment")).status).toBe(200);
    expect((await send("a..b", "subscription_preapproval")).status).toBe(200);
    expect(receivePayment).not.toHaveBeenCalled();
    expect(receiveSubscription).not.toHaveBeenCalled();
  });

  it("asks for the notice again when something fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    receivePayment.mockRejectedValue(new Error("down"));
    expect((await send()).status).toBe(500);
  });

  it("remembers the last notice of each result", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(readNotices()).toEqual({});
    await send();
    expect(readNotices()).toEqual({ accepted: { at: expect.any(String) } });
    await send("123", "payment", "other");
    receivePayment.mockRejectedValue(new Error("down"));
    await send();
    expect(readNotices()).toEqual({
      accepted: { at: expect.any(String) },
      refused: { at: expect.any(String) },
      failed: { at: expect.any(String), error: "down" },
    });
  });
});
