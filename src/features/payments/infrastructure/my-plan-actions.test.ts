import { beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.fn();
const signedIn = vi.fn();
const read = vi.fn();
const stop = vi.fn();
vi.unmock("@/features/payments/infrastructure/my-plan-actions");
vi.mock("@/features/auth/infrastructure/session", () => ({ requireAllowedSession: () => session(), signedInEmail: () => signedIn() }));
vi.mock("@/shared/db/get-db", () => ({ getDb: () => "db" }));
vi.mock("./my-plan", () => ({ readMyPlan: (...args: unknown[]) => read(...args) }));
vi.mock("./stop-charging", () => ({ stopCharging: (...args: unknown[]) => stop(...args) }));

import { cancelMyPlan, loadMyPlan } from "./my-plan-actions";

const planWith = (state: string) => ({ accessUntil: null, subscription: { state }, payments: [] });

describe("Mi plan actions", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    session.mockResolvedValue({ user: { email: "ana@x.com" } });
    signedIn.mockResolvedValue("ana@x.com");
    stop.mockResolvedValue(true);
  });

  it("does nothing without a session", async () => {
    session.mockResolvedValue(null);
    signedIn.mockResolvedValue(null);
    expect(await loadMyPlan()).toEqual({ ok: false, error: "unauthorized" });
    expect(await cancelMyPlan()).toEqual({ ok: false, error: "unauthorized" });
    expect(read).not.toHaveBeenCalled();
    expect(stop).not.toHaveBeenCalled();
  });

  it("cancels the subscription of the person signed in", async () => {
    read.mockResolvedValue(planWith("cancelled"));
    expect(await cancelMyPlan()).toEqual({ ok: true, plan: planWith("cancelled") });
    expect(stop).toHaveBeenCalledWith("db", "ana@x.com");
  });

  it("lets someone whose access ended cancel, but not read their plan as a member", async () => {
    session.mockResolvedValue(null);
    read.mockResolvedValue(planWith("cancelled"));
    expect((await cancelMyPlan()).ok).toBe(true);
    expect((await loadMyPlan()).ok).toBe(false);
  });

  it("never says it was cancelled while it goes on, even when Mercado Pago gave no error", async () => {
    read.mockResolvedValue(planWith("active"));
    expect(await cancelMyPlan()).toEqual({ ok: false, error: "failed" });
  });

  it("says it failed when Mercado Pago did not cancel it", async () => {
    stop.mockResolvedValue(false);
    expect(await cancelMyPlan()).toEqual({ ok: false, error: "failed" });
  });
});
