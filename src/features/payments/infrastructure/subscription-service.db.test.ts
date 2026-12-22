import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { addAllowed } from "@/features/access/infrastructure/allowlist-repository";
import { allowedEmails } from "@/features/access/infrastructure/schema";
import { createDb, type DbHandle } from "@/shared/db/client";
import { testDatabaseUrl, truncateAllTables } from "@/shared/db/testing/test-db";
import type { PlanId } from "../domain/plans";
import { receivePayment } from "./payment-service";
import { createPurchase, type ProviderPayment } from "./payments-repository";
import { cancelSubscription, receiveSubscription, startPurchase, type CheckoutProvider, type ProviderSubscription } from "./subscription-service";

const day = (text: string) => new Date(`${text}T12:00:00.000Z`);

describe("monthly subscriptions and access", () => {
  let handle: DbHandle;
  let now: Date;
  let subscription: ProviderSubscription;
  let purchaseId: string;
  const db = () => handle.db;
  const entry = async () => (await db().select().from(allowedEmails).where(eq(allowedEmails.email, "ana@x.com")))[0] ?? null;
  const ends = async () => (await entry())?.accessUntil;

  const news = (patch: Partial<ProviderSubscription>) => {
    subscription = { ...subscription, ...patch, updatedAt: now };
    return receiveSubscription({ db: db(), readSubscription: async () => subscription }, "sub");
  };
  const charge = (id: string, status = "approved", amount = 25_000) => {
    const payment: ProviderPayment = { id, purchaseId, status, amount, received: amount, updatedAt: now };
    return receivePayment({ db: db(), now: () => now, readPayment: async () => payment }, id);
  };
  const buy = async (planId: PlanId = "solo", trial = true) => {
    purchaseId = await createPurchase(db(), { planId, email: "ana@x.com", payerEmail: "ana.mp@x.com" });
    subscription = { id: "sub", purchaseId, status: "pending", amount: planId === "solo" ? 25_000 : 50_000, trial, nextPaymentAt: day("2027-01-08"), updatedAt: now };
  };

  beforeAll(() => {
    handle = createDb(testDatabaseUrl());
  });
  afterAll(async () => {
    await handle.close();
  });
  beforeEach(async () => {
    await truncateAllTables(handle.db);
    now = day("2027-01-01");
    await buy();
  });

  it("opens the app for the free days once the card is in, not before", async () => {
    await news({ status: "pending" });
    expect(await entry()).toBeNull();
    await news({ status: "authorized" });
    expect(await entry()).toMatchObject({ role: "member", mentorEmail: null, accessUntil: day("2027-01-15") }); // free until the 8th, plus 7 days
  });

  it("gives nothing for being active without free days until the first charge", async () => {
    await buy("solo", false);
    await news({ status: "authorized" });
    expect(await entry()).toBeNull();
    await charge("p1");
    expect(await ends()).toEqual(day("2027-02-08")); // a month, plus 7 days
  });

  it("adds a month with each charge, once, and nothing with a refused one", async () => {
    await news({ status: "authorized" });
    now = day("2027-01-08");
    await charge("p1");
    await charge("p1");
    expect(await ends()).toEqual(day("2027-02-15"));
    now = day("2027-02-08");
    await charge("p2", "rejected");
    expect(await ends()).toEqual(day("2027-02-15"));
    now = day("2027-02-11"); // the retry works
    await charge("p3");
    expect(await ends()).toEqual(day("2027-03-18"));
  });

  it("keeps the last day of short months", async () => {
    now = day("2027-01-31");
    await charge("p1");
    expect(await ends()).toEqual(day("2027-03-07")); // 28 February plus 7 days
  });

  it("ends a cancelled subscription when what was paid ends, without the 7 days", async () => {
    await news({ status: "authorized" });
    now = day("2027-01-08");
    await charge("p1");
    now = day("2027-01-20");
    await news({ status: "cancelled" });
    expect(await ends()).toEqual(day("2027-02-08"));
  });

  it("ignores older news of a subscription", async () => {
    const old = { ...subscription, status: "authorized" };
    now = day("2027-01-02");
    await news({ status: "authorized" });
    now = day("2027-01-03");
    await news({ status: "cancelled" });
    await receiveSubscription({ db: db(), readSubscription: async () => old }, "sub");
    expect(await ends()).toEqual(day("2027-01-08"));
  });

  it("takes back the month of a returned charge", async () => {
    await news({ status: "authorized" });
    now = day("2027-01-08");
    await charge("p1");
    now = day("2027-01-09");
    await charge("p1", "refunded");
    expect(await ends()).toEqual(day("2027-01-15"));
  });

  it("makes a new coach an admin, and leaves people enabled by hand as they are", async () => {
    await addAllowed(db(), "ana@x.com", null, { mentorEmail: "fran@x.com" });
    await news({ status: "authorized" });
    expect(await entry()).toMatchObject({ role: "member", mentorEmail: "fran@x.com", accessUntil: null });
    await db().delete(allowedEmails);
    await buy("coach-month");
    await news({ status: "authorized" });
    expect(await entry()).toMatchObject({ role: "admin", accessUntil: day("2027-01-15") });
  });

  it("does not shorten a longer access that came from another payment", async () => {
    await news({ status: "authorized" });
    await db().update(allowedEmails).set({ accessUntil: day("2028-01-01") });
    now = day("2027-01-05");
    await news({ status: "cancelled" });
    expect(await ends()).toEqual(day("2028-01-01"));
  });

  it("refuses a subscription for less than the price or that is not ours", async () => {
    await news({ status: "authorized", amount: 1 });
    await news({ status: "authorized", amount: 25_000, purchaseId: "other" });
    expect(await entry()).toBeNull();
  });

  describe("buying and cancelling", () => {
    let opened: Array<Record<string, unknown>>;
    const cancelled: string[] = [];
    const provider: CheckoutProvider = {
      openCheckout: async (input) => (opened.push({ kind: "once", ...input }), "https://mp/once"),
      openSubscription: async (input) => (opened.push({ kind: "monthly", ...input }), { id: `sub-${opened.length}`, url: "https://mp/monthly" }),
      cancelSubscription: async (id) => void cancelled.push(id),
      readSubscription: async () => ({ ...subscription, status: "cancelled", updatedAt: now }),
    };
    const start = (planId: PlanId, email = "bea@x.com") =>
      startPurchase({ db: db(), provider, returnUrl: "https://somosdeploy.com/x" }, { planId, email, payerEmail: "bea.mp@x.com" });
    beforeEach(() => {
      opened = [];
      cancelled.length = 0;
    });

    it("opens each plan with its price, free days and instalments", async () => {
      expect(await start("solo")).toBe("https://mp/monthly");
      expect(await start("training")).toBe("https://mp/once");
      expect(opened).toMatchObject([
        { kind: "monthly", amount: 25_000, payerEmail: "bea.mp@x.com", trial: { frequency: 7, unit: "days" } },
        { kind: "once", amount: 350_000, instalments: 3 },
      ]);
    });

    it("gives the free days once per person, even after leaving a checkout half way", async () => {
      await start("solo");
      await start("solo");
      expect(opened[1]).toMatchObject({ trial: { frequency: 7 } });
      purchaseId = String(opened[1]!.purchaseId);
      await news({ id: "sub-2", purchaseId, status: "authorized" });
      await start("solo", "another@x.com"); // same Mercado Pago account
      expect(opened[2]!.trial).toBeUndefined();
    });

    it("cancels the active subscription of the person, and says when there is none", async () => {
      expect(await cancelSubscription({ db: db(), provider }, "ana@x.com")).toBe(false);
      await news({ status: "authorized" });
      now = day("2027-01-02");
      expect(await cancelSubscription({ db: db(), provider }, "Ana@x.com")).toBe(true);
      expect(cancelled).toEqual(["sub"]);
      expect(await ends()).toEqual(day("2027-01-08"));
      expect(await cancelSubscription({ db: db(), provider }, "ana@x.com")).toBe(false);
    });
  });
});
