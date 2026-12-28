import { beforeEach, describe, expect, it, vi } from "vitest";
import { recordNotice, resetNotices } from "@/features/payments/infrastructure/notice-status";

const requireOwnerSession = vi.hoisted(() => vi.fn());
vi.mock("@/features/auth/infrastructure/session", () => ({ requireOwnerSession }));
const getMigrationStatus = vi.hoisted(() => vi.fn());
vi.mock("@/shared/db/migrate-on-start", () => ({ getMigrationStatus }));
vi.mock("next/server", () => ({ connection: async () => {} }));

import { GET } from "./route";

const at = new Date("2026-12-28T19:00:00Z");
const read = async () => {
  const response = await GET();
  return { status: response.status, body: await response.json() };
};

describe("health", () => {
  beforeEach(() => {
    resetNotices();
    getMigrationStatus.mockReset().mockReturnValue({ state: "ok" });
    requireOwnerSession.mockReset().mockResolvedValue({ user: {} });
  });

  it("shows an owner the last notice of each result", async () => {
    recordNotice("accepted", at);
    recordNotice("refused", at);
    recordNotice("failed", at, "Mercado Pago answered 401 to a payment read");
    expect(await read()).toEqual({
      status: 200,
      body: {
        migrations: { state: "ok" },
        mercadoPagoNotices: {
          accepted: { at: at.toISOString() },
          refused: { at: at.toISOString() },
          failed: { at: at.toISOString(), error: "Mercado Pago answered 401 to a payment read" },
        },
      },
    });
  });

  it("shows anyone else only the state of the migrations", async () => {
    recordNotice("accepted", at);
    requireOwnerSession.mockRejectedValue(new Error("not signed in"));
    expect(await read()).toEqual({ status: 200, body: { migrations: { state: "ok" } } });
    requireOwnerSession.mockResolvedValue(null);
    expect((await read()).body).toEqual({ migrations: { state: "ok" } });
  });

  it("tells the error of a failed migration to an owner only", async () => {
    getMigrationStatus.mockReturnValue({ state: "failed", error: "access denied" });
    expect(await read()).toMatchObject({ status: 503, body: { migrations: { state: "failed", error: "access denied" } } });
    requireOwnerSession.mockResolvedValue(null);
    expect(await read()).toEqual({ status: 503, body: { migrations: { state: "failed" } } });
  });
});
