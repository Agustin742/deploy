import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { addAllowed } from "@/features/access/infrastructure/allowlist-repository";
import { allowedEmails } from "@/features/access/infrastructure/schema";
import { createDb, type DbHandle } from "@/shared/db/client";
import { testDatabaseUrl, truncateAllTables } from "@/shared/db/testing/test-db";
import { PLANS, type PlanId } from "../domain/plans";
import { receivePayment } from "./payment-service";
import { createPurchase, type ProviderPayment } from "./payments-repository";
import { purchases } from "./schema";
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
    await db().delete(purchases); // a person who never had free days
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

  it("adds the days of a session to a running subscription, and takes each one back alone", async () => {
    await buy("solo", false);
    const solo = purchaseId;
    await charge("a1");
    expect(await ends()).toEqual(day("2027-02-08"));
    purchaseId = await createPurchase(db(), { planId: "session", email: "ana@x.com", payerEmail: "ana@x.com" });
    const session = purchaseId;
    await charge("s1", "approved", PLANS.session.amount);
    expect(await ends()).toEqual(day("2027-03-10"));
    purchaseId = solo;
    now = day("2027-02-01");
    await charge("a2");
    expect(await ends()).toEqual(day("2027-04-07")); // 2027-03-08 and the 30 days
    now = day("2027-02-02");
    await charge("a2", "refunded");
    expect(await ends()).toEqual(day("2027-03-10"));
    purchaseId = session;
    await charge("s1", "refunded", PLANS.session.amount);
    expect(await ends()).toEqual(day("2027-02-08"));
  });

  it("does not count again the days of a session that already passed", async () => {
    await buy("solo", false);
    await charge("a1");
    await db().update(allowedEmails).set({ accessUntil: day("2027-03-10") });
    now = day("2027-06-01");
    await charge("a2");
    expect(await ends()).toEqual(day("2027-07-08"));
  });

  it("does not let back in someone removed when old news of the subscription arrives", async () => {
    await buy("solo", false);
    await charge("a1");
    await db().delete(allowedEmails);
    await news({ status: "cancelled" });
    await charge("a1", "refunded");
    expect(await entry()).toBeNull();
  });

  it("gives the free days once, even through checkouts opened before using them", async () => {
    const first = purchaseId;
    await buy();
    const second = purchaseId;
    await news({ id: "sub-a", purchaseId: first, status: "authorized" });
    now = day("2027-01-07");
    await news({ id: "sub-a", purchaseId: first, status: "cancelled" });
    await news({ id: "sub-b", purchaseId: second, status: "authorized", nextPaymentAt: day("2027-01-14") });
    expect(await ends()).toEqual(day("2027-01-08"));
    now = day("2027-01-14");
    await charge("p1");
    expect(await ends()).toEqual(day("2027-02-21"));
  });

  it("keeps the time paid with another subscription when a charge is returned", async () => {
    await buy("solo", false);
    now = day("2027-01-08");
    await charge("a1");
    await news({ id: "sub-a", status: "cancelled" });
    await buy("solo", false);
    now = day("2027-01-27");
    await charge("b1");
    expect(await ends()).toEqual(day("2027-03-06"));
    now = day("2027-01-28");
    await news({ id: "sub-b", status: "cancelled" });
    await charge("b1", "refunded");
    expect(await ends()).toEqual(day("2027-02-08"));
  });

  it("ends a cancelled subscription even if its amount was lowered", async () => {
    await news({ status: "authorized" });
    now = day("2027-01-02");
    await news({ status: "cancelled", amount: 1 });
    expect(await ends()).toEqual(day("2027-01-08"));
  });

  it("refuses a subscription for less than the price or that is not ours", async () => {
    await news({ status: "authorized", amount: 1 });
    await news({ status: "authorized", amount: 25_000, purchaseId: "other" });
    expect(await entry()).toBeNull();
  });

  describe("buying and cancelling", () => {
    let opened: Array<Record<string, unknown>>;
    const cancelled: string[] = [];
    let readsFail = false;
    const provider: CheckoutProvider = {
      openCheckout: async (input) => (opened.push({ kind: "once", ...input }), "https://mp/once"),
      openSubscription: async (input) => (opened.push({ kind: "monthly", ...input }), { id: `sub-${opened.length}`, url: "https://mp/monthly" }),
      cancelSubscription: async (id) => {
        if (subscription.status === "cancelled") throw new Error("already cancelled");
        cancelled.push(id);
        subscription = { ...subscription, status: "cancelled", updatedAt: now };
      },
      readSubscription: async () => {
        if (readsFail) throw new Error("down");
        return subscription;
      },
    };
    const start = (planId: PlanId, email = "bea@x.com") =>
      startPurchase({ db: db(), provider, returnUrl: "https://somosdeploy.com/x" }, { planId, email, payerEmail: "bea.mp@x.com" }).then(({ url }) => url);
    beforeEach(() => {
      opened = [];
      cancelled.length = 0;
      readsFail = false;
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

    it("cancels in Mercado Pago when the notice of the subscription never came", async () => {
      await start("solo", "ana@x.com");
      purchaseId = String(opened[0]!.purchaseId);
      subscription = { ...subscription, id: "sub-1", purchaseId, status: "authorized", trial: false };
      await charge("p1");
      expect(await cancelSubscription({ db: db(), provider }, "ana@x.com")).toBe(true);
      expect(cancelled).toEqual(["sub-1"]);
      expect(await ends()).toEqual(day("2027-02-01"));
    });

    it("can be asked again when it was cancelled but not saved", async () => {
      await news({ status: "authorized" });
      now = day("2027-01-02");
      subscription = { ...subscription, status: "cancelled", updatedAt: now };
      readsFail = true;
      await expect(cancelSubscription({ db: db(), provider }, "ana@x.com")).rejects.toThrow("down");
      readsFail = false;
      expect(await cancelSubscription({ db: db(), provider }, "ana@x.com")).toBe(true);
      expect(await ends()).toEqual(day("2027-01-08"));
    });

    it("leaves a checkout that was never accepted alone", async () => {
      await start("solo", "ana@x.com");
      expect(await cancelSubscription({ db: db(), provider }, "ana@x.com")).toBe(false);
      expect(cancelled).toEqual([]);
    });
  });
});
