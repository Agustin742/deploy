import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createDb, type DbHandle } from "@/shared/db/client";
import { testDatabaseUrl, truncateAllTables } from "@/shared/db/testing/test-db";

type Staff = { session: { user: { email: string } }; role: "owner" | "admin" };
const staff = vi.hoisted(() => ({ current: null as null | Staff }));
const database = vi.hoisted(() => ({ current: null as unknown }));
vi.mock("@/features/auth/infrastructure/session", () => ({ requireStaffSession: async () => staff.current }));
vi.mock("@/shared/db/get-db", () => ({ getDb: () => database.current }));

import {
  addAllowedEmail,
  listAllowedEmails,
  removeAllowedEmail,
  setEntryMentor,
  setEntryRole,
} from "./admin-actions";
import { addAllowed, findAllowed, isListed } from "./allowlist-repository";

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
});
