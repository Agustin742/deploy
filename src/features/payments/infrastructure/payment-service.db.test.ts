import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { addAllowed } from "@/features/access/infrastructure/allowlist-repository";
import { allowedEmails } from "@/features/access/infrastructure/schema";
import { createDb, type DbHandle } from "@/shared/db/client";
import { testDatabaseUrl, truncateAllTables } from "@/shared/db/testing/test-db";
import { PLANS, type PlanId } from "../domain/plans";
import { createPurchase, type ProviderPayment } from "./payments-repository";
import { receivePayment } from "./payment-service";
import { purchases } from "./schema";
import { countSessionCredits } from "./session-credits";

describe("one-time payments and access", () => {
  let handle: DbHandle;
  let inMercadoPago: ProviderPayment | null;
  const db = () => handle.db;
  const NOW = new Date("2027-01-31T12:00:00.000Z");
  const IN_A_YEAR = new Date("2028-01-31T12:00:00.000Z");
  const receive = () => receivePayment({ db: db(), now: () => NOW, readPayment: async () => inMercadoPago }, "1");
  const pay = async (planId: PlanId, amount: number, patch: Partial<ProviderPayment> = {}) => {
    const purchaseId = await createPurchase(db(), { planId, email: "carla@x.com", payerEmail: "carla@x.com" });
    inMercadoPago = { id: "1", purchaseId, status: "approved", amount, received: amount, updatedAt: NOW, ...patch };
    return receive();
  };
  const until = (accessUntil: Date) => db().update(allowedEmails).set({ accessUntil }).where(eq(allowedEmails.email, "carla@x.com"));
  const entry = async () => (await db().select().from(allowedEmails).where(eq(allowedEmails.email, "carla@x.com")))[0] ?? null;

  beforeAll(() => {
    handle = createDb(testDatabaseUrl());
  });
  afterAll(async () => {
    await handle.close();
  });
  beforeEach(async () => {
    await truncateAllTables(handle.db);
  });

  it("gives a new coach a year, once", async () => {
    expect(await pay("coach-year", 500_000)).toBe("approved");
    expect(await entry()).toMatchObject({ role: "admin", mentorEmail: null, accessUntil: IN_A_YEAR });
    expect(await receive()).toBe("known");
    expect(await entry()).toMatchObject({ accessUntil: IN_A_YEAR });
  });

  it("adds the year to the time a coach has left, or starts today when it ended", async () => {
    await addAllowed(db(), "carla@x.com", null, { role: "admin" });
    await until(new Date("2027-03-10T00:00:00.000Z"));
    await pay("coach-year", 500_000);
    expect(await entry()).toMatchObject({ accessUntil: new Date("2028-03-10T00:00:00.000Z") });
    await until(new Date("2026-06-01T00:00:00.000Z"));
    await pay("coach-year", 500_000, { id: "2" });
    expect(await entry()).toMatchObject({ accessUntil: IN_A_YEAR });
  });

  it("never touches someone enabled by hand: no end date, same role, same coach", async () => {
    await addAllowed(db(), "carla@x.com", null, { mentorEmail: "fran@x.com" });
    expect(await pay("coach-year", 500_000)).toBe("approved");
    expect(await entry()).toMatchObject({ role: "member", mentorEmail: "fran@x.com", accessUntil: null });
  });

  it("gives whoever pays the training a year as a coach, and takes it back with the money", async () => {
    expect(await pay("training", 350_000)).toBe("approved");
    await receive();
    expect(await entry()).toMatchObject({ role: "admin", mentorEmail: null, accessUntil: IN_A_YEAR });
    inMercadoPago = { ...inMercadoPago!, status: "refunded", updatedAt: new Date(NOW.getTime() + 1000) };
    await receive();
    expect((await entry())!.accessUntil).toEqual(NOW);
  });

  it("leaves a client who pays the training as they are: the founders make them a coach", async () => {
    await addAllowed(db(), "carla@x.com", null, { mentorEmail: "fran@x.com" });
    await until(new Date("2027-03-10T00:00:00.000Z"));
    expect(await pay("training", 350_000)).toBe("approved");
    expect(await entry()).toMatchObject({ role: "member", mentorEmail: "fran@x.com", accessUntil: new Date("2027-03-10T00:00:00.000Z") });
  });

  describe("a session with the founders", () => {
    const DAY = 86_400_000;
    const inDays = (days: number) => new Date(NOW.getTime() + days * DAY);
    const refund = () => {
      inMercadoPago = { ...inMercadoPago!, status: "refunded", updatedAt: new Date(NOW.getTime() + 1000) };
      return receive();
    };

    it("gives a new person 30 days and one session to book, once", async () => {
      expect(await pay("session", PLANS.session.amount)).toBe("approved");
      await receive();
      expect(await entry()).toMatchObject({ role: "member", mentorEmail: null, accessUntil: inDays(30) });
      expect(await countSessionCredits(db(), " Carla@x.com")).toBe(1);
    });

    it("adds 30 days to the time left, and leaves someone enabled by hand without an end date", async () => {
      await addAllowed(db(), "carla@x.com", null, {});
      await pay("session", PLANS.session.amount);
      expect(await entry()).toMatchObject({ accessUntil: null });
      await until(inDays(10));
      await pay("session", PLANS.session.amount, { id: "2" });
      expect(await entry()).toMatchObject({ accessUntil: inDays(40) });
      expect(await countSessionCredits(db(), "carla@x.com")).toBe(2);
    });

    it("takes the days and the session back when the money is returned, but not the time a subscription paid", async () => {
      await pay("session", PLANS.session.amount);
      await refund();
      expect((await entry())!.accessUntil).toEqual(NOW);
      expect(await countSessionCredits(db(), "carla@x.com")).toBe(0);

      await pay("session", PLANS.session.amount, { id: "2" });
      const subscription = await createPurchase(db(), { planId: "solo", email: "carla@x.com", payerEmail: "carla@x.com" });
      await db().update(purchases).set({ accessEnd: inDays(20) }).where(eq(purchases.id, subscription));
      await refund();
      expect((await entry())!.accessUntil).toEqual(inDays(20));
    });

    it("counts no session for a payment below the price", async () => {
      expect(await pay("session", 1_000)).toBe("wrong_amount");
      expect(await countSessionCredits(db(), "carla@x.com")).toBe(0);
      expect(await entry()).toBeNull();
    });
  });

  it("takes the year back when the money is returned", async () => {
    await pay("coach-year", 500_000);
    inMercadoPago = { ...inMercadoPago!, status: "refunded", updatedAt: new Date(NOW.getTime() + 1000) };
    expect(await receive()).toBe("reversed");
    expect((await entry())!.accessUntil).toEqual(NOW);
  });

  it("takes back only its own year however many times it is disputed, and gives it back when the dispute is won", async () => {
    const IN_TWO_YEARS = new Date("2029-01-31T12:00:00.000Z");
    let second = 0;
    const turns = async (status: string) => {
      inMercadoPago = { ...inMercadoPago!, id: "1", status, updatedAt: new Date(NOW.getTime() + ++second * 1000) };
      await receive();
      return (await entry())!.accessUntil;
    };
    await pay("coach-year", 500_000);
    const first = inMercadoPago!;
    await pay("coach-year", 500_000, { id: "2" });
    inMercadoPago = first;
    expect(await turns("charged_back")).toEqual(IN_A_YEAR);
    expect(await turns("in_mediation")).toEqual(IN_A_YEAR);
    expect(await turns("charged_back")).toEqual(IN_A_YEAR);
    expect(await turns("approved")).toEqual(IN_TWO_YEARS);
    expect(await turns("refunded")).toEqual(IN_A_YEAR);
  });

  it("takes nothing back for a payment that gave nothing", async () => {
    await addAllowed(db(), "carla@x.com", null, { mentorEmail: "fran@x.com" });
    await pay("coach-year", 500_000);
    const end = new Date("2028-06-01T00:00:00.000Z");
    await db().update(allowedEmails).set({ role: "admin", accessUntil: end }).where(eq(allowedEmails.email, "carla@x.com"));
    inMercadoPago = { ...inMercadoPago!, status: "refunded", updatedAt: new Date(NOW.getTime() + 1000) };
    await receive();
    expect((await entry())!.accessUntil).toEqual(end);
  });

  it("gives nothing for a pending, short, foreign or missing payment", async () => {
    expect(await pay("coach-year", 500_000, { status: "pending" })).toBe("known");
    expect(await pay("coach-year", 1, { id: "2" })).toBe("wrong_amount");
    expect(await pay("coach-year", 500_000, { id: "3", purchaseId: "other-sale" })).toBe("unknown_purchase");
    inMercadoPago = null;
    expect(await receive()).toBe("unknown_purchase");
    expect(await entry()).toBeNull();
  });
});
