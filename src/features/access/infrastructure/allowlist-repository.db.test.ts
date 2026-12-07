import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { createDb, type DbHandle } from "@/shared/db/client";
import { testDatabaseUrl, truncateAllTables } from "@/shared/db/testing/test-db";
import { addAllowed, findAllowed, listAllowed, removeAllowed, setMentor, setRole } from "./allowlist-repository";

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
