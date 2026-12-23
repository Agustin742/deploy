import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { createDb, type DbHandle } from "@/shared/db/client";
import { session, user } from "@/shared/db/schema";
import { testDatabaseUrl, truncateAllTables } from "@/shared/db/testing/test-db";

type Staff = { session: { user: { email: string } }; role: "owner" | "admin" };
const staff = vi.hoisted(() => ({ current: null as null | Staff }));
const database = vi.hoisted(() => ({ current: null as unknown }));
vi.mock("@/features/auth/infrastructure/session", () => ({ requireStaffSession: async () => staff.current }));
vi.mock("@/shared/db/get-db", () => ({ getDb: () => database.current }));

const provider = vi.hoisted(() => ({ readSubscription: vi.fn(), cancelSubscription: vi.fn() }));
vi.mock("@/features/payments/infrastructure/mercado-pago", () => ({ createMercadoPago: () => provider }));

import { purchases } from "@/features/payments/infrastructure/schema";
import {
  addAllowedEmail,
  listAllowedEmails,
  removeAllowedEmail,
  setEntryMentor,
  setEntryRole,
} from "./admin-actions";
import { addAllowed, findAllowed, isListed } from "./allowlist-repository";
import { allowedEmails } from "./schema";

const as = (email: string, role: Staff["role"]) => {
  staff.current = { session: { user: { email } }, role };
};

describe("allowlist admin actions", () => {
  let handle: DbHandle;

  beforeAll(() => {
    handle = createDb(testDatabaseUrl());
    database.current = handle.db;
  });
  afterAll(async () => {
    await handle.close();
  });
  beforeEach(async () => {
    staff.current = null;
    await truncateAllTables(handle.db);
  });

  it("rejects every action for someone who is not an owner or admin and writes nothing", async () => {
    expect(await addAllowedEmail("ana@example.com")).toEqual({ ok: false, error: "forbidden" });
    expect(await removeAllowedEmail("ana@example.com")).toEqual({ ok: false, error: "forbidden" });
    expect(await listAllowedEmails()).toEqual({ ok: false, error: "forbidden" });
    expect(await setEntryRole("ana@example.com", "admin")).toEqual({ ok: false, error: "forbidden" });
    expect(await setEntryMentor("ana@example.com", null)).toEqual({ ok: false, error: "forbidden" });
    expect(await isListed(handle.db, "ana@example.com")).toBe(false);
  });

  it("closes the sessions of an email nobody proved yet before giving it something by hand", async () => {
    const enter = async (email: string, emailVerified: boolean) => {
      await handle.db.insert(user).values({ id: email, name: "", email, emailVerified });
      await handle.db.insert(session).values({ id: email, userId: email, token: email, expiresAt: new Date(Date.now() + 60_000) });
      await addAllowed(handle.db, email, null);
    };
    const open = async () => (await handle.db.select().from(session)).map(({ userId }) => userId).sort();
    as("owner@example.com", "owner");
    await addAllowedEmail("coach@example.com", "admin");
    for (const email of ["added@x.com", "coached@x.com", "raised@x.com", "other@x.com"]) await enter(email, false);
    await enter("proven@x.com", true);

    await addAllowedEmail("added@x.com");
    await setEntryMentor("coached@x.com", "coach@example.com");
    await setEntryRole("raised@x.com", "admin");
    await setEntryRole("proven@x.com", "admin");
    expect(await open()).toEqual(["other@x.com", "proven@x.com"]);
  });

  it("lets an owner add (normalized, idempotent), list and remove", async () => {
    as("Owner@Example.com", "owner");
    await addAllowedEmail("  Ana@Example.COM ");
    const again = await addAllowedEmail("ana@example.com");
    expect(again).toMatchObject({ ok: true });
    if (!again.ok) return;
    expect(again.emails).toHaveLength(1);
    expect(again.emails[0]).toMatchObject({
      email: "ana@example.com",
      addedBy: "owner@example.com",
      role: "member",
      mentorEmail: null,
    });
    expect(await isListed(handle.db, "ANA@example.com")).toBe(true);

    const removed = await removeAllowedEmail("Ana@Example.com");
    expect(removed).toEqual({ ok: true, emails: [] });
  });

  describe("someone with a monthly subscription", () => {
    const until = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
    let status: string;
    beforeEach(async () => {
      as("owner@example.com", "owner");
      vi.stubEnv("MERCADO_PAGO_ACCESS_TOKEN", "token");
      status = "authorized";
      provider.cancelSubscription.mockReset().mockImplementation(async () => void (status = "cancelled"));
      provider.readSubscription.mockReset().mockImplementation(async () => ({ id: "sub", purchaseId: "p", status, amount: 25_000, trial: false, nextPaymentAt: null, updatedAt: new Date() }));
      await handle.db.insert(allowedEmails).values({ email: "ana@x.com", accessUntil: until });
      await handle.db.insert(purchases).values({ id: "p", planId: "solo", email: "ana@x.com", payerEmail: "ana@x.com", amount: 25_000, subscriptionId: "sub", subscriptionStatus: "authorized", paidUntil: until, accessEnd: until });
    });
    afterEach(() => {
      vi.unstubAllEnvs();
      vi.restoreAllMocks();
    });

    it("is no longer charged when removed, and stays out", async () => {
      expect(await removeAllowedEmail("ana@x.com")).toEqual({ ok: true, emails: [] });
      expect(provider.cancelSubscription).toHaveBeenCalledWith("sub");
    });

    it("is enabled without an end when the founders make them a coach, and no longer charged", async () => {
      await setEntryRole("ana@x.com", "admin");
      expect(await findAllowed(handle.db, "ana@x.com")).toMatchObject({ role: "admin" });
      const [row] = await handle.db.select().from(allowedEmails).where(eq(allowedEmails.email, "ana@x.com"));
      expect(row!.accessUntil).toBeNull();
      expect(status).toBe("cancelled");
    });

    it("is left as they were when Mercado Pago does not cancel", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      provider.cancelSubscription.mockRejectedValue(new Error("down"));
      expect(await removeAllowedEmail("ana@x.com")).toEqual({ ok: false, error: "still_charging" });
      expect(await setEntryRole("ana@x.com", "admin")).toEqual({ ok: false, error: "still_charging" });
      expect(await findAllowed(handle.db, "ana@x.com")).toMatchObject({ role: "member" });
    });
  });

  describe("a coach who pays", () => {
    const inAYear = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
    const coach = (accessUntil: Date | null) => handle.db.insert(allowedEmails).values({ email: "fran@x.com", role: "admin", accessUntil });
    const clients = (count: number, patch: { accessUntil?: Date } = {}) =>
      handle.db.insert(allowedEmails).values(Array.from({ length: count }, (_, i) => ({ email: `c${i}@x.com`, mentorEmail: "fran@x.com", ...patch })));

    it("covers up to 10 clients, and removing one makes room", async () => {
      await coach(inAYear);
      await clients(9);
      as("fran@x.com", "admin");
      expect(await addAllowedEmail("tenth@x.com")).toMatchObject({ ok: true });
      expect(await addAllowedEmail("eleventh@x.com")).toEqual({ ok: false, error: "coach_full" });
      expect(await isListed(handle.db, "eleventh@x.com")).toBe(false);
      expect(await addAllowedEmail("tenth@x.com")).toMatchObject({ ok: true }); // already theirs
      await removeAllowedEmail("c0@x.com");
      expect(await addAllowedEmail("eleventh@x.com")).toMatchObject({ ok: true });
    });

    it("cannot pass the limit with two additions at once", async () => {
      await coach(inAYear);
      await clients(9);
      as("fran@x.com", "admin");
      const results = await Promise.all([addAllowedEmail("a@x.com"), addAllowedEmail("b@x.com")]);
      expect(results.filter((r) => r.ok)).toHaveLength(1);
    });

    it("does not count clients who pay for themselves", async () => {
      await coach(inAYear);
      await clients(10, { accessUntil: inAYear });
      as("fran@x.com", "admin");
      expect(await addAllowedEmail("new@x.com")).toMatchObject({ ok: true });
    });

    it("has no limit when enabled by hand, nor for the owner", async () => {
      await coach(null);
      await clients(10);
      as("fran@x.com", "admin");
      expect(await addAllowedEmail("new@x.com")).toMatchObject({ ok: true });
      await handle.db.update(allowedEmails).set({ accessUntil: inAYear }).where(eq(allowedEmails.email, "fran@x.com"));
      as("owner@x.com", "owner");
      await addAllowedEmail("other@x.com");
      expect(await setEntryMentor("other@x.com", "fran@x.com")).toMatchObject({ ok: true });
    });
  });

  it("rejects invalid emails and roles", async () => {
    as("owner@example.com", "owner");
    expect(await addAllowedEmail("not-an-email")).toEqual({ ok: false, error: "invalid_email" });
    expect(await addAllowedEmail(42 as unknown as string)).toEqual({ ok: false, error: "invalid_email" });
    expect(await addAllowedEmail("ana@example.com", "owner" as never)).toEqual({ ok: false, error: "invalid_role" });
    expect(await setEntryRole("ana@example.com", "boss" as never)).toEqual({ ok: false, error: "invalid_role" });
  });

  it("lets the owner add admins, promote, demote and reassign members", async () => {
    as("owner@example.com", "owner");
    await addAllowedEmail("admin@example.com", "admin");
    await addAllowedEmail("ana@example.com");
    expect(await findAllowed(handle.db, "admin@example.com")).toMatchObject({ role: "admin" });

    expect(await setEntryMentor("ana@example.com", "admin@example.com")).toMatchObject({ ok: true });
    expect(await findAllowed(handle.db, "ana@example.com")).toMatchObject({ mentorEmail: "admin@example.com" });

    // Only admins can mentor; only members are mentored.
    expect(await setEntryMentor("ana@example.com", "nobody@example.com")).toEqual({ ok: false, error: "invalid_mentor" });
    expect(await setEntryMentor("admin@example.com", null)).toEqual({ ok: false, error: "invalid_mentor" });

    expect(await setEntryMentor("ana@example.com", null)).toMatchObject({ ok: true });
    expect(await findAllowed(handle.db, "ana@example.com")).toMatchObject({ mentorEmail: null });

    await setEntryRole("ana@example.com", "admin");
    expect(await findAllowed(handle.db, "ana@example.com")).toMatchObject({ role: "admin" });
    await setEntryRole("ana@example.com", "member");
    expect(await findAllowed(handle.db, "ana@example.com")).toMatchObject({ role: "member" });
  });

  it("lets an admin add and remove only their own members and see only them", async () => {
    await addAllowed(handle.db, "admin@example.com", "owner@example.com", { role: "admin" });
    await addAllowed(handle.db, "other@example.com", "owner@example.com", { role: "admin" });
    await addAllowed(handle.db, "bea@example.com", "owner@example.com");
    await addAllowed(handle.db, "carla@example.com", "other@example.com", { mentorEmail: "other@example.com" });
    as("Admin@Example.com", "admin");

    const added = await addAllowedEmail("ana@example.com");
    expect(added).toMatchObject({ ok: true });
    if (!added.ok) return;
    expect(added.emails.map((e) => e.email)).toEqual(["ana@example.com"]);
    expect(await findAllowed(handle.db, "ana@example.com")).toMatchObject({
      role: "member",
      mentorEmail: "admin@example.com",
      addedBy: "admin@example.com",
    });

    // Someone else's entry: not taken over, not removed, not listed.
    expect(await addAllowedEmail("bea@example.com")).toEqual({ ok: false, error: "taken" });
    expect(await findAllowed(handle.db, "bea@example.com")).toMatchObject({ mentorEmail: null });
    expect(await removeAllowedEmail("bea@example.com")).toEqual({ ok: false, error: "forbidden" });
    expect(await removeAllowedEmail("carla@example.com")).toEqual({ ok: false, error: "forbidden" });
    expect(await removeAllowedEmail("other@example.com")).toEqual({ ok: false, error: "forbidden" });
    expect(await isListed(handle.db, "bea@example.com")).toBe(true);
    expect(await isListed(handle.db, "other@example.com")).toBe(true);

    // Owner-only actions.
    expect(await addAllowedEmail("dani@example.com", "admin")).toEqual({ ok: false, error: "forbidden" });
    expect(await setEntryRole("ana@example.com", "admin")).toEqual({ ok: false, error: "forbidden" });
    expect(await setEntryMentor("bea@example.com", "admin@example.com")).toEqual({ ok: false, error: "forbidden" });
    expect(await isListed(handle.db, "dani@example.com")).toBe(false);

    expect(await removeAllowedEmail("ana@example.com")).toEqual({ ok: true, emails: [] });
  });
  it("keeps admins apart: no removing another admin, no taking over a member in another case", async () => {
    await addAllowed(handle.db, "a@x.com", null, { role: "admin" });
    await addAllowed(handle.db, "b@x.com", null, { role: "admin" });
    await addAllowed(handle.db, "m1@x.com", "a@x.com", { mentorEmail: "a@x.com" });

    as("a@x.com", "admin");
    expect(await removeAllowedEmail("b@x.com")).toEqual({ ok: false, error: "forbidden" });
    const again = await addAllowedEmail("M1@X.COM");
    expect(again).toMatchObject({ ok: true });
    if (again.ok) expect(again.emails.map((e) => e.email)).toEqual(["m1@x.com"]);
    expect(await setEntryRole("m1@x.com", "admin")).toEqual({ ok: false, error: "forbidden" });
    expect(await setEntryMentor("m1@x.com", "a@x.com")).toEqual({ ok: false, error: "forbidden" });

    as("b@x.com", "admin");
    expect(await addAllowedEmail("M1@X.COM")).toEqual({ ok: false, error: "taken" });
    expect(await findAllowed(handle.db, "m1@x.com")).toMatchObject({ role: "member", mentorEmail: "a@x.com" });
    expect(await isListed(handle.db, "b@x.com")).toBe(true);
  });

  it("lets the owner reassign only members, only to admins, and keeps a demoted admin's members in her pool", async () => {
    await addAllowed(handle.db, "a@x.com", null, { role: "admin" });
    await addAllowed(handle.db, "b@x.com", null, { role: "admin" });
    await addAllowed(handle.db, "m1@x.com", "a@x.com", { mentorEmail: "a@x.com" });
    as("owner@x.com", "owner");
    expect(await setEntryMentor("m1@x.com", "owner@x.com")).toEqual({ ok: false, error: "invalid_mentor" });
    expect(await setEntryMentor("b@x.com", "a@x.com")).toEqual({ ok: false, error: "invalid_mentor" });

    await setEntryRole("a@x.com", "member");
    const list = await listAllowedEmails();
    expect(list.ok && list.emails.find((e) => e.email === "m1@x.com")).toMatchObject({ mentorEmail: null });
  });
});
