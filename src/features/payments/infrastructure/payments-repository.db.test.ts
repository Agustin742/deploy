import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDb, type DbHandle } from "@/shared/db/client";
import { testDatabaseUrl, truncateAllTables } from "@/shared/db/testing/test-db";
import { createPurchase, findPurchase, recordPayment, type ProviderPayment } from "./payments-repository";
import { payments } from "./schema";

describe("payments ledger", () => {
  let handle: DbHandle;
  const db = () => handle.db;
  const at = (minute: number) => new Date(Date.UTC(2027, 0, 10, 12, minute));
  const payment = (purchaseId: string, patch: Partial<ProviderPayment> = {}): ProviderPayment => ({
    id: "195781137553",
    purchaseId,
    status: "approved",
    amount: 350_000,
    received: 335_650.25,
    updatedAt: at(5),
    ...patch,
  });
  const buy = () => createPurchase(db(), { planId: "training", email: " Ana@X.com ", payerEmail: "Ana.MP@X.com" });

  beforeAll(() => {
    handle = createDb(testDatabaseUrl());
  });
  afterAll(async () => {
    await handle.close();
  });
  beforeEach(async () => {
    await truncateAllTables(handle.db);
  });

  it("keeps the price of the day of the purchase, with both emails normalized", async () => {
    const id = await buy();
    expect(await findPurchase(db(), id)).toMatchObject({ planId: "training", email: "ana@x.com", payerEmail: "ana.mp@x.com", amount: 350_000 });
    expect(await findPurchase(db(), "nope")).toBeNull();
  });

  it("counts a payment once, even when its notice arrives twice or at the same time", async () => {
    const id = await buy();
    const results = await Promise.all([recordPayment(db(), payment(id)), recordPayment(db(), payment(id))]);
    expect(results.sort()).toEqual(["approved", "known"]);
    expect(await recordPayment(db(), payment(id, { updatedAt: at(9) }))).toBe("known");
    expect(await db().select().from(payments)).toMatchObject([{ id: "195781137553", purchaseId: id, status: "approved", amount: 350_000, received: 335_650.25 }]);
  });

  it("counts a payment that starts pending when it is approved", async () => {
    const id = await buy();
    expect(await recordPayment(db(), payment(id, { status: "pending", updatedAt: at(1) }))).toBe("known");
    expect(await recordPayment(db(), payment(id))).toBe("approved");
  });

  it("does not let an older notice undo a refund", async () => {
    const id = await buy();
    await recordPayment(db(), payment(id));
    expect(await recordPayment(db(), payment(id, { status: "refunded", updatedAt: at(8) }))).toBe("reversed");
    expect(await recordPayment(db(), payment(id))).toBe("known");
    expect(await db().select().from(payments)).toMatchObject([{ status: "refunded" }]);
  });

  it("does not count again a payment that was disputed and approved again", async () => {
    const id = await buy();
    await recordPayment(db(), payment(id));
    expect(await recordPayment(db(), payment(id, { status: "in_mediation", updatedAt: at(7) }))).toBe("known");
    expect(await recordPayment(db(), payment(id, { updatedAt: at(8) }))).toBe("known");
  });

  it("does not let news of the same moment undo a refund", async () => {
    const id = await buy();
    await recordPayment(db(), payment(id));
    await recordPayment(db(), payment(id, { status: "refunded" }));
    expect(await recordPayment(db(), payment(id))).toBe("known");
    expect(await db().select().from(payments)).toMatchObject([{ status: "refunded", countedAt: null }]);
  });

  it("refuses a payment without its purchase, and keeps one for less than the price without counting it", async () => {
    const id = await buy();
    expect(await recordPayment(db(), payment("nope"))).toBe("unknown_purchase");
    expect(await recordPayment(db(), payment(id, { amount: 100 }))).toBe("wrong_amount");
    expect(await db().select().from(payments)).toMatchObject([{ amount: 100, countedAt: null }]);
  });

  it("does not move a payment to another purchase", async () => {
    const [first, second] = [await buy(), await buy()];
    await recordPayment(db(), payment(first));
    expect(await recordPayment(db(), payment(second, { updatedAt: at(9) }))).toBe("unknown_purchase");
    expect(await db().select().from(payments)).toMatchObject([{ purchaseId: first }]);
  });
});
