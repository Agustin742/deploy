import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { addAllowed, setRole } from "@/features/access/infrastructure/allowlist-repository";
import { createDb, type DbHandle } from "@/shared/db/client";
import { testDatabaseUrl, truncateAllTables } from "@/shared/db/testing/test-db";
import { PLANS, type PlanId } from "../domain/plans";
import { readEndedAccess } from "./ended-access";
import { readMyPlan } from "./my-plan";
import { readPaymentsReport } from "./payments-report";
import { receivePayment } from "./payment-service";
import { cancelSubscription, receiveSubscription, startPurchase, type CheckoutProvider, type ProviderSubscription } from "./subscription-service";
import type { ProviderPayment } from "./payments-repository";

const DAY = 86_400_000;

describe("what a person sees in Mi plan", () => {
  let handle: DbHandle;
  let subscription: ProviderSubscription;
  let now: Date;
  const db = () => handle.db;
  const inDays = (days: number) => new Date(now.getTime() + days * DAY);
  const provider: CheckoutProvider = {
    openCheckout: async () => "https://mp/once",
    openSubscription: async () => ({ id: "sub1", url: "https://mp/monthly" }),
    cancelSubscription: async () => {
      subscription = { ...subscription, status: "cancelled", updatedAt: new Date(now.getTime() + 5000) };
    },
    readSubscription: async () => subscription,
  };
  const buy = async (planId: PlanId, email = "ana@x.com") => (await startPurchase({ db: db(), provider, returnUrl: "https://x" }, { planId, email, payerEmail: email })).purchaseId;
  const pay = (purchaseId: string, amount: number, patch: Partial<ProviderPayment> = {}) => {
    const payment: ProviderPayment = { id: "1", purchaseId, status: "approved", amount, received: amount, updatedAt: now, ...patch };
    return receivePayment({ db: db(), now: () => now, readPayment: async () => payment }, payment.id);
  };
  const subscribe = async () => {
    const purchaseId = await buy("solo");
    subscription = { id: "sub1", purchaseId, status: "authorized", amount: 25_000, trial: true, nextPaymentAt: inDays(7), updatedAt: now };
    await receiveSubscription({ db: db(), readSubscription: provider.readSubscription }, "sub1");
    return purchaseId;
  };
  const read = () => readMyPlan(db(), " Ana@X.com ", now);

  beforeAll(() => {
    handle = createDb(testDatabaseUrl());
  });
  afterAll(() => handle.close());
  beforeEach(async () => {
    now = new Date();
    now.setMilliseconds(0);
    await truncateAllTables(db());
  });

  it("has nothing to charge for someone enabled by hand", async () => {
    await addAllowed(db(), "ana@x.com", null);
    expect(await read()).toEqual({ accessUntil: null, subscription: null, payments: [] });
  });

  it("goes from the free days to cancelled with the end it had announced", async () => {
    await subscribe();
    const before = await read();
    expect(before.subscription).toMatchObject({ state: "free", amount: 25_000, paidUntil: inDays(7).toISOString(), openAfterCancel: inDays(7).toISOString() });
    expect(before.accessUntil).toBe(inDays(14).toISOString());

    await cancelSubscription({ db: db(), provider }, "ana@x.com");
    const after = await read();
    expect(after.subscription?.state).toBe("cancelled");
    expect(after.accessUntil).toBe(before.subscription!.openAfterCancel);
  });

  it("keeps the days of a session paid apart when cancelling", async () => {
    await subscribe();
    await pay(await buy("session"), PLANS.session.amount);
    const before = await read();
    expect(before.subscription?.openAfterCancel).toBe(inDays(44).toISOString());
    await cancelSubscription({ db: db(), provider }, "ana@x.com");
    expect((await read()).accessUntil).toBe(before.subscription!.openAfterCancel);
  });

  it("tells why someone who was let in cannot come in", async () => {
    expect(await readEndedAccess(db(), "ana@x.com", now)).toBeNull();

    await subscribe();
    now = inDays(20);
    expect(await readEndedAccess(db(), "ana@x.com", now)).toMatchObject({ reason: "time", charging: "unpaid" });
    await cancelSubscription({ db: db(), provider }, "ana@x.com");
    expect(await readEndedAccess(db(), "ana@x.com", now)).toMatchObject({ reason: "time", charging: null });

    await addAllowed(db(), "leo@x.com", null, { mentorEmail: "coach@x.com" });
    expect(await readEndedAccess(db(), "leo@x.com", now)).toEqual({ reason: "coach" });
  });

  it("tells the founders who paid to be a coach and is still a client", async () => {
    await addAllowed(db(), "ana@x.com", null, { mentorEmail: "fran@x.com" });
    await pay(await buy("training"), 350_000);
    const report = await readPaymentsReport(db(), now);
    expect(report.attention).toEqual([{ kind: "make_coach", email: "ana@x.com", name: "Capacitación para coaches" }]);
    expect(report.payments).toMatchObject([{ email: "ana@x.com", amount: 350_000, state: "paid" }]);
    await setRole(db(), "ana@x.com", "admin");
    expect((await readPaymentsReport(db(), now)).attention).toEqual([]);
  });

  it("lists what was paid and returned, and nothing of other people nor unfinished", async () => {
    const mine = await buy("session");
    await pay(mine, PLANS.session.amount);
    await pay(mine, PLANS.session.amount, { id: "2", updatedAt: new Date(now.getTime() - 2 * DAY) });
    await pay(mine, PLANS.session.amount, { id: "2", status: "refunded", updatedAt: new Date(now.getTime() - DAY) });
    await pay(mine, PLANS.session.amount, { id: "3", status: "rejected" });
    await pay(await buy("session", "eva@x.com"), PLANS.session.amount, { id: "4" });
    expect((await read()).payments.map(({ id, returned }) => [id, returned])).toEqual([
      ["1", false],
      ["2", true],
    ]);
  });
});
