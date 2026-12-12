import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createDb, type DbHandle } from "@/shared/db/client";
import * as schema from "@/shared/db/schema";
import { testDatabaseUrl, truncateAllTables } from "@/shared/db/testing/test-db";

type Staff = { session: { user: { email: string } }; role: "owner" | "admin" };
const staff = vi.hoisted(() => ({ current: null as null | Staff }));
const member = vi.hoisted(() => ({ current: null as null | { user: { id: string; email: string } } }));
const database = vi.hoisted(() => ({ current: null as unknown }));
vi.mock("@/features/auth/infrastructure/session", () => ({
  requireStaffSession: async () => staff.current,
  requireAllowedSession: async () => member.current,
}));
vi.mock("@/shared/db/get-db", () => ({ getDb: () => database.current }));

import { MAX_COACH_VARIABLES } from "../domain/coach-variables";
import { addCoachVariable, loadCoachVariables, loadMyCoachAreas, removeCoachVariable } from "./coach-variable-actions";

const asStaff = (email: string, role: Staff["role"]) => {
  staff.current = { session: { user: { email } }, role };
};
const asUser = (email: string) => {
  member.current = { user: { id: email, email } };
};
const names = (r: Awaited<ReturnType<typeof loadCoachVariables>>) => (r.ok ? r.variables.map((v) => v.name) : r.error);

describe("coach variable actions", () => {
  let handle: DbHandle;
  const db = () => handle.db;
  const previousOwners = process.env.OWNER_EMAILS;

  beforeAll(() => {
    handle = createDb(testDatabaseUrl());
    database.current = handle.db;
    process.env.OWNER_EMAILS = "owner@example.com";
  });
  afterAll(async () => {
    process.env.OWNER_EMAILS = previousOwners;
    await handle.close();
  });
  beforeEach(async () => {
    staff.current = null;
    member.current = null;
    await truncateAllTables(db());
    await db()
      .insert(schema.allowedEmails)
      .values([
        { email: "ana@example.com", mentorEmail: "carla@example.com" },
        { email: "beto@example.com" },
        { email: "carla@example.com", role: "admin" },
        { email: "dario@example.com", role: "admin" },
      ]);
  });

  it("keeps each admin's list apart and the owners' list for members with no admin", async () => {
    asStaff("Carla@example.com", "admin");
    expect(names(await addCoachVariable("  Inglés  ", " Practicar 20 minutos por día "))).toEqual(["Inglés"]);
    asStaff("dario@example.com", "admin");
    expect(names(await addCoachVariable("Portfolio"))).toEqual(["Portfolio"]);
    asStaff("owner@example.com", "owner");
    expect(names(await addCoachVariable("Bienestar"))).toEqual(["Bienestar"]);

    asUser("ana@example.com");
    expect(await loadMyCoachAreas()).toEqual({ ok: true, areas: [{ name: "Inglés", example: "Practicar 20 minutos por día" }] });
    asUser("beto@example.com");
    expect(await loadMyCoachAreas()).toEqual({ ok: true, areas: [{ name: "Bienestar", example: "" }] });
    asUser("dario@example.com");
    expect(await loadMyCoachAreas()).toEqual({ ok: true, areas: [{ name: "Portfolio", example: "" }] });
    asUser("owner@example.com");
    expect(await loadMyCoachAreas()).toEqual({ ok: true, areas: [{ name: "Bienestar", example: "" }] });
  });

  it("refuses duplicates, base variables, bad names and more than the maximum", async () => {
    asStaff("carla@example.com", "admin");
    await addCoachVariable("Inglés");
    expect(await addCoachVariable("inglés")).toEqual({ ok: false, error: "duplicate" });
    expect(await addCoachVariable("Mejora continua")).toEqual({ ok: false, error: "duplicate" });
    expect(await addCoachVariable("  ")).toEqual({ ok: false, error: "invalid" });
    expect(await addCoachVariable("Portfolio", "x".repeat(201))).toEqual({ ok: false, error: "invalid" });
    for (let i = 1; i < MAX_COACH_VARIABLES; i++) await addCoachVariable(`Área ${i}`);
    expect(await addCoachVariable("Una más")).toEqual({ ok: false, error: "too_many" });
  });

  it("removes only the caller's own variable", async () => {
    asStaff("carla@example.com", "admin");
    const added = await addCoachVariable("Inglés");
    const id = added.ok ? added.variables[0].id : -1;
    asStaff("dario@example.com", "admin");
    await removeCoachVariable(id);
    asStaff("carla@example.com", "admin");
    expect(names(await loadCoachVariables())).toEqual(["Inglés"]);
    expect(names(await removeCoachVariable(id))).toEqual([]);
  });

  it("answers forbidden without a staff session and nothing without a session", async () => {
    expect(await loadCoachVariables()).toEqual({ ok: false, error: "forbidden" });
    expect(await addCoachVariable("Inglés")).toEqual({ ok: false, error: "forbidden" });
    expect(await loadMyCoachAreas()).toEqual({ ok: false });
  });
});
