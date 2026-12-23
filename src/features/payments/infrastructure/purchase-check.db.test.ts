import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { allowedEmails } from "@/features/access/infrastructure/schema";
import { createDb, type DbHandle } from "@/shared/db/client";
import { testDatabaseUrl, truncateAllTables } from "@/shared/db/testing/test-db";
import type { PlanId } from "../domain/plans";
import { createPurchase } from "./payments-repository";
import { findObstacle, MAX_PURCHASES_PER_DAY } from "./purchase-check";
import { purchases } from "./schema";

const EMAIL = "ana@x.com";
const now = new Date();
const inDays = (days: number) => new Date(now.getTime() + days * 86_400_000);

describe("what stops a purchase before the checkout", () => {
  let handle: DbHandle;
  const db = () => handle.db;
  const obstacle = (planId: PlanId, email = EMAIL) => findObstacle({ db: db(), now, owners: ["owner@x.com"] }, { planId, email });
  const allow = (role: string, accessUntil: Date | null) => db().insert(allowedEmails).values({ email: EMAIL, role, accessUntil });
  const subscribe = async (subscriptionStatus: string) => {
    const id = await createPurchase(db(), { planId: "coach-month", email: EMAIL, payerEmail: EMAIL });
    await db().update(purchases).set({ subscriptionId: "sub", subscriptionStatus }).where(eq(purchases.id, id));
  };

  beforeAll(() => {
    handle = createDb(testDatabaseUrl());
  });
  afterAll(async () => {
    await handle.close();
  });
  beforeEach(async () => {
    await truncateAllTables(db());
  });

  it("lets a new person buy any plan", async () => {
    for (const planId of ["solo", "coach-month", "coach-year", "training"] as const) expect(await obstacle(planId)).toBeNull();
  });

  it("stops someone enabled by hand, and the owners, however the email is written", async () => {
    await allow("member", null);
    expect(await obstacle("solo", " Ana@X.com ")).toBe("already_enabled");
    expect(await obstacle("coach-year")).toBe("already_enabled");
    expect(await obstacle("solo", "Owner@x.com")).toBe("already_enabled");
  });

  it("stops a plan for another role, even when the access ended", async () => {
    await allow("member", inDays(-5));
    expect(await obstacle("coach-month")).toBe("other_role");
    expect(await obstacle("coach-year")).toBe("other_role");
    expect(await obstacle("solo")).toBeNull();
  });

  it("stops a second plan while a subscription is running, not after it is cancelled or before it is accepted", async () => {
    await subscribe("pending");
    expect(await obstacle("coach-month")).toBeNull();
    await subscribe("cancelled");
    expect(await obstacle("coach-month")).toBeNull();
    await subscribe("authorized");
    expect(await obstacle("coach-month")).toBe("subscription_running");
    expect(await obstacle("coach-year")).toBe("subscription_running");
  });

  it("stops a subscription while there is time left, but a year adds to it", async () => {
    await allow("admin", inDays(5));
    expect(await obstacle("coach-month")).toBe("time_left");
    expect(await obstacle("coach-year")).toBeNull();
  });

  it("sends to the founders whoever lost the access with their coach, instead of saying it is enabled", async () => {
    await db().insert(allowedEmails).values({ email: "carla@x.com", role: "admin", accessUntil: inDays(-40) });
    await db().insert(allowedEmails).values({ email: EMAIL, mentorEmail: "carla@x.com" });
    for (const planId of ["solo", "session"] as const) expect(await obstacle(planId)).toBe("coach_ended");
    await db().update(allowedEmails).set({ accessUntil: inDays(-5) }).where(eq(allowedEmails.email, "carla@x.com"));
    expect(await obstacle("solo")).toBe("already_enabled");
  });

  it("lets the founders' own clients pay a session at any moment, and nobody else's", async () => {
    await subscribe("authorized");
    await allow("member", null);
    expect(await obstacle("session")).toBeNull();
    const followedBy = (mentorEmail: string) => db().update(allowedEmails).set({ mentorEmail }).where(eq(allowedEmails.email, EMAIL));
    await followedBy("owner@x.com");
    expect(await obstacle("session")).toBeNull();
    await followedBy("carla@x.com");
    expect(await obstacle("session")).toBe("other_coach");
    await db().update(allowedEmails).set({ role: "admin", mentorEmail: null }).where(eq(allowedEmails.email, EMAIL));
    expect(await obstacle("session")).toBe("other_role");
    expect(await obstacle("session", "owner@x.com")).toBe("already_enabled");
  });

  it("never stops the training, except for the owners", async () => {
    await allow("member", null);
    await subscribe("authorized");
    expect(await obstacle("training")).toBeNull();
    expect(await obstacle("training", " Owner@X.com ")).toBe("already_enabled");
  });

  it("stops an email that opens too many checkouts in a day", async () => {
    for (let i = 0; i < MAX_PURCHASES_PER_DAY; i++) await createPurchase(db(), { planId: "solo", email: EMAIL, payerEmail: EMAIL });
    expect(await obstacle("solo")).toBe("too_many");
    expect(await obstacle("solo", "otra@x.com")).toBeNull();
  });
});
