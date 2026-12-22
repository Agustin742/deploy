import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { createDb, type DbHandle } from "@/shared/db/client";
import { testDatabaseUrl, truncateAllTables } from "@/shared/db/testing/test-db";
import { allowedEmails } from "./schema";
import { addAllowed, findActiveRole, findAllowed, listAllowed, removeAllowed, setMentor, setRole } from "./allowlist-repository";

describe("allowlist roles and mentors", () => {
  let handle: DbHandle;
  const db = () => handle.db;

  beforeAll(() => {
    handle = createDb(testDatabaseUrl());
  });
  afterAll(async () => {
    await handle.close();
  });
  beforeEach(async () => {
    await truncateAllTables(handle.db);
  });

  it("stores new entries as members of the owner pool by default", async () => {
    await addAllowed(db(), "Ana@X.com", "owner@x.com");
    expect(await findAllowed(db(), "ana@x.com")).toMatchObject({ role: "member", mentorEmail: null, addedBy: "owner@x.com" });
    expect(await findAllowed(db(), "nadie@x.com")).toBeNull();
  });

  it("keeps role and mentor when an existing email is added again", async () => {
    await addAllowed(db(), "ana@x.com", "admin@x.com", { mentorEmail: "Admin@X.com" });
    await addAllowed(db(), "ana@x.com", "other@x.com", { role: "admin", mentorEmail: "other@x.com" });
    expect(await findAllowed(db(), "ana@x.com")).toMatchObject({ role: "member", mentorEmail: "admin@x.com", addedBy: "admin@x.com" });
  });

  it("lists only an admin's members when scoped", async () => {
    await addAllowed(db(), "admin@x.com", null, { role: "admin" });
    await addAllowed(db(), "ana@x.com", "admin@x.com", { mentorEmail: "admin@x.com" });
    await addAllowed(db(), "bea@x.com", "owner@x.com");
    expect((await listAllowed(db(), { mentorEmail: "ADMIN@x.com" })).map((e) => e.email)).toEqual(["ana@x.com"]);
    expect(await listAllowed(db())).toHaveLength(3);
  });

  it("sends an admin's members to the owner pool when the admin is demoted or removed", async () => {
    await addAllowed(db(), "admin@x.com", null, { role: "admin" });
    await addAllowed(db(), "ana@x.com", "admin@x.com", { mentorEmail: "admin@x.com" });
    await setRole(db(), "admin@x.com", "member");
    expect(await findAllowed(db(), "admin@x.com")).toMatchObject({ role: "member" });
    expect(await findAllowed(db(), "ana@x.com")).toMatchObject({ mentorEmail: null });

    await setRole(db(), "admin@x.com", "admin");
    await setMentor(db(), "ana@x.com", "admin@x.com");
    await removeAllowed(db(), "admin@x.com");
    expect(await findAllowed(db(), "admin@x.com")).toBeNull();
    expect(await findAllowed(db(), "ana@x.com")).toMatchObject({ mentorEmail: null });
  });

  it("clears the mentor of a member promoted to admin and never assigns a mentor to an admin", async () => {
    await addAllowed(db(), "ana@x.com", "admin@x.com", { mentorEmail: "admin@x.com" });
    await setRole(db(), "ana@x.com", "admin");
    expect(await findAllowed(db(), "ana@x.com")).toMatchObject({ role: "admin", mentorEmail: null });
    await setMentor(db(), "ana@x.com", "someone@x.com");
    expect(await findAllowed(db(), "ana@x.com")).toMatchObject({ mentorEmail: null });
  });

  it("reads an unknown stored role as member", async () => {
    await addAllowed(db(), "ana@x.com", null);
    await handle.db.execute(sql`update allowed_emails set role = 'superuser' where email = 'ana@x.com'`);
    expect(await findAllowed(db(), "ana@x.com")).toMatchObject({ role: "member" });
  });
});

describe("access with an end date", () => {
  let handle: DbHandle;
  const NOW = new Date("2027-01-31T12:00:00.000Z");
  const daysFromNow = (days: number) => new Date(NOW.getTime() + days * 24 * 60 * 60 * 1000);
  const endsAt = (email: string, accessUntil: Date) =>
    handle.db.update(allowedEmails).set({ accessUntil }).where(eq(allowedEmails.email, email));
  const roleNow = (email: string) => findActiveRole(handle.db, email, NOW);

  beforeAll(() => {
    handle = createDb(testDatabaseUrl());
  });
  afterAll(async () => {
    await handle.close();
  });
  beforeEach(async () => {
    await truncateAllTables(handle.db);
    await addAllowed(handle.db, "coach@x.com", null, { role: "admin" });
    await addAllowed(handle.db, "ana@x.com", "coach@x.com", { mentorEmail: "coach@x.com" });
  });

  it("never ends for the people enabled by hand, and is null for unknown emails", async () => {
    expect(await roleNow(" Ana@X.com ")).toBe("member");
    expect(await roleNow("coach@x.com")).toBe("admin");
    expect(await roleNow("nadie@x.com")).toBeNull();
  });

  it("lasts until its end date, and the entry stays listed afterwards", async () => {
    await endsAt("ana@x.com", daysFromNow(1));
    expect(await roleNow("ana@x.com")).toBe("member");
    await endsAt("ana@x.com", NOW);
    expect(await roleNow("ana@x.com")).toBeNull();
    expect(await findAllowed(handle.db, "ana@x.com")).toMatchObject({ mentorEmail: "coach@x.com" });
  });

  it("gives a coach's clients 30 more days after the coach's access ends", async () => {
    await endsAt("coach@x.com", daysFromNow(-29));
    expect(await roleNow("coach@x.com")).toBeNull();
    expect(await roleNow("ana@x.com")).toBe("member");
    await endsAt("coach@x.com", daysFromNow(-30));
    expect(await roleNow("ana@x.com")).toBeNull();
  });

  it("keeps the 30 days, and no more, when a coach who paid is removed or made a member", async () => {
    await addAllowed(handle.db, "beto@x.com", "coach@x.com", { mentorEmail: "coach@x.com" });
    await endsAt("beto@x.com", daysFromNow(200)); // pays for themselves
    await endsAt("coach@x.com", daysFromNow(-10));
    await setRole(handle.db, "coach@x.com", "member", NOW);
    expect(await roleNow("ana@x.com")).toBe("member");
    expect(await findActiveRole(handle.db, "ana@x.com", daysFromNow(20))).toBeNull();
    expect(await findActiveRole(handle.db, "beto@x.com", daysFromNow(199))).toBe("member");

    await addAllowed(handle.db, "eva@x.com", null, { role: "admin" });
    await addAllowed(handle.db, "leo@x.com", "eva@x.com", { mentorEmail: "eva@x.com" });
    await endsAt("eva@x.com", daysFromNow(100));
    await removeAllowed(handle.db, "eva@x.com", NOW);
    expect(await findActiveRole(handle.db, "leo@x.com", daysFromNow(29))).toBe("member");
    expect(await findActiveRole(handle.db, "leo@x.com", daysFromNow(30))).toBeNull();
  });

  it("keeps a client who has their own end date apart from the coach's", async () => {
    await endsAt("coach@x.com", daysFromNow(-60));
    await endsAt("ana@x.com", daysFromNow(5));
    expect(await roleNow("ana@x.com")).toBe("member");
  });
});
