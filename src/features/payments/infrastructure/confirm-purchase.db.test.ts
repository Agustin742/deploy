import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { addAllowed } from "@/features/access/infrastructure/allowlist-repository";
import { allowedEmails } from "@/features/access/infrastructure/schema";
import { createDb, type DbHandle } from "@/shared/db/client";
import { user } from "@/shared/db/schema";
import { testDatabaseUrl, truncateAllTables } from "@/shared/db/testing/test-db";
import type { PlanId } from "../domain/plans";
import { confirmPurchase, entryOf, type ConfirmDeps } from "./confirm-purchase";
import { createPurchase, findPurchase, type ProviderPayment, type Purchase } from "./payments-repository";
import { receivePayment } from "./payment-service";
import { purchases } from "./schema";
import type { ProviderSubscription } from "./subscription-service";

const DAY = 86_400_000;
const OWNERS = ["owner@x.com"];

describe("a buyer who comes back from paying", () => {
  let handle: DbHandle;
  let paid: ProviderPayment[];
  let subscription: ProviderSubscription | null;
  let now: Date;
  const db = () => handle.db;
  const onSessionPaid = vi.fn(async () => {});
  const deps = (): ConfirmDeps => ({
    db: db(),
    now: () => now,
    readPayment: async (id) => paid.find((payment) => payment.id === id) ?? null,
    findPayments: async (purchaseId) => paid.filter((payment) => payment.purchaseId === purchaseId).map(({ id }) => id),
    readSubscription: async (id) => (subscription?.id === id ? subscription : null),
    onSessionPaid,
  });
  const buy = async (planId: PlanId): Promise<Purchase> => (await findPurchase(db(), await createPurchase(db(), { planId, email: "carla@x.com", payerEmail: "carla@x.com" })))!;
  const payment = (purchase: Purchase, patch: Partial<ProviderPayment> = {}): ProviderPayment => ({ id: "1", purchaseId: purchase.id, status: "approved", amount: purchase.amount, received: purchase.amount, updatedAt: now, ...patch });
  const entry = async () => (await db().select().from(allowedEmails).where(eq(allowedEmails.email, "carla@x.com")))[0] ?? null;

  beforeAll(() => {
    handle = createDb(testDatabaseUrl());
  });
  afterAll(() => handle.close());
  beforeEach(async () => {
    paid = [];
    subscription = null;
    now = new Date();
    now.setMilliseconds(0);
    onSessionPaid.mockClear();
    await truncateAllTables(db());
  });

  it("gives the access when the notice was lost, and a late notice adds nothing", async () => {
    const purchase = await buy("session");
    paid = [payment(purchase)];
    expect(await confirmPurchase(deps(), { paymentId: "1", purchase: null })).toBe(true);
    const until = new Date(now.getTime() + 30 * DAY);
    expect(await entry()).toMatchObject({ role: "member", accessUntil: until });
    expect(onSessionPaid).toHaveBeenCalledWith("carla@x.com");

    expect(await receivePayment(deps(), "1")).toBe("known");
    expect(await confirmPurchase(deps(), { paymentId: "1", purchase })).toBe(true);
    expect(await entry()).toMatchObject({ accessUntil: until });
  });

  it("finds the payment by the purchase when the address does not bring it", async () => {
    const purchase = await buy("session");
    paid = [payment(purchase)];
    expect(await confirmPurchase(deps(), { purchase })).toBe(true);
    expect(await entry()).not.toBeNull();
  });

  it("gives nothing for a payment that is not approved, is short, or is not ours", async () => {
    const purchase = await buy("session");
    paid = [payment(purchase, { status: "in_process" })];
    expect(await confirmPurchase(deps(), { paymentId: "1", purchase })).toBe(false);
    paid = [payment(purchase, { id: "2", amount: 1 }), payment(purchase, { id: "3", purchaseId: "someone-else" })];
    expect(await confirmPurchase(deps(), { paymentId: "2", purchase: null })).toBe(false);
    expect(await confirmPurchase(deps(), { paymentId: "3", purchase: null })).toBe(false);
    expect(await confirmPurchase(deps(), { paymentId: "../users/me", subscriptionId: "a/b", purchase: null })).toBe(false);
    expect(await entry()).toBeNull();
  });

  it("starts the free days of a subscription, and counts the first charge of one without them", async () => {
    const purchase = await buy("solo");
    await db().update(purchases).set({ subscriptionId: "sub1" }).where(eq(purchases.id, purchase.id));
    const next = new Date(now.getTime() + 7 * DAY);
    subscription = { id: "sub1", purchaseId: purchase.id, status: "pending", amount: purchase.amount, trial: true, nextPaymentAt: next, updatedAt: now };
    expect(await confirmPurchase(deps(), { subscriptionId: "sub1", purchase: null })).toBe(false);

    subscription = { ...subscription, status: "authorized" };
    expect(await confirmPurchase(deps(), { subscriptionId: "sub1", purchase: null })).toBe(true);
    expect((await findPurchase(db(), purchase.id))?.paidUntil).toEqual(next);

    await truncateAllTables(db());
    const charged = await buy("solo");
    subscription = { ...subscription, purchaseId: charged.id, trial: false };
    paid = [payment(charged)];
    expect(await confirmPurchase(deps(), { purchase: { ...charged, subscriptionId: "sub1" } })).toBe(true);
    expect((await entry())?.accessUntil).toBeTruthy();
  });

  describe("how they get in", () => {
    const pay = async () => {
      const purchase = await buy("session");
      paid = [payment(purchase)];
      await confirmPurchase(deps(), { paymentId: "1", purchase });
      return purchase;
    };
    const account = () => db().insert(user).values({ id: "u1", name: "", email: "carla@x.com", emailVerified: true });

    it("lets a new person in directly", async () => {
      expect(await entryOf({ db: db(), now, owners: OWNERS }, await pay())).toBe("direct");
    });

    it("never opens the account of an owner, whatever was paid", async () => {
      const purchase = (await findPurchase(db(), await createPurchase(db(), { planId: "training", email: "owner@x.com", payerEmail: "eva@x.com" })))!;
      paid = [payment(purchase)];
      await confirmPurchase(deps(), { paymentId: "1", purchase });
      expect(await entryOf({ db: db(), now, owners: OWNERS }, purchase)).toBe("mail");
    });

    it("lets nobody in with a lookalike of another email", async () => {
      const purchase = (await findPurchase(db(), await createPurchase(db(), { planId: "session", email: "c\u00e1rla@x.com", payerEmail: "eva@x.com" })))!;
      paid = [payment(purchase)];
      await confirmPurchase(deps(), { paymentId: "1", purchase });
      expect(await entryOf({ db: db(), now, owners: OWNERS }, purchase)).toBe("none");
    });

    it("asks for proof when another purchase had paid that access, even if its money went back", async () => {
      const mine = await buy("session");
      const theirs = await buy("session");
      paid = [payment(theirs, { id: "2" })];
      await confirmPurchase(deps(), { paymentId: "2", purchase: theirs });
      expect(await entryOf({ db: db(), now, owners: OWNERS }, theirs)).toBe("direct");
      paid.push(payment(mine, { id: "3" }));
      await confirmPurchase(deps(), { paymentId: "3", purchase: mine });
      expect(await entryOf({ db: db(), now, owners: OWNERS }, mine)).toBe("mail");
      paid[0] = payment(theirs, { id: "2", status: "refunded", updatedAt: new Date(now.getTime() + 1000) });
      await receivePayment(deps(), "2");
      expect(await entryOf({ db: db(), now, owners: OWNERS }, mine)).toBe("mail");
    });

    it("asks for proof of the email when it already has an account", async () => {
      await account();
      expect(await entryOf({ db: db(), now, owners: OWNERS }, await pay())).toBe("mail");
    });

    it("asks for proof when someone else had opened that access, even without an account", async () => {
      await addAllowed(db(), "carla@x.com", "fran@x.com");
      expect(await entryOf({ db: db(), now, owners: OWNERS }, await pay())).toBe("mail");
    });

    it("asks for proof when the access is older than the purchase", async () => {
      const purchase = await pay();
      await db().update(allowedEmails).set({ createdAt: new Date(purchase.createdAt.getTime() - DAY) });
      expect(await entryOf({ db: db(), now, owners: OWNERS }, purchase)).toBe("mail");
    });

    it("opens nothing for a purchase that was not paid, even if the email has access", async () => {
      await pay();
      expect(await entryOf({ db: db(), now, owners: OWNERS }, await buy("session"))).toBe("none");
    });

    it("lets a new coach who paid the training in directly", async () => {
      const training = await buy("training");
      paid = [payment(training, { id: "9" })];
      await confirmPurchase(deps(), { paymentId: "9", purchase: training });
      expect(await entryOf({ db: db(), now, owners: OWNERS }, training)).toBe("direct");
    });
  });
});
