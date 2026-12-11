import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createDb, type DbHandle } from "@/shared/db/client";
import * as schema from "@/shared/db/schema";
import { testDatabaseUrl, truncateAllTables } from "@/shared/db/testing/test-db";

const database = vi.hoisted(() => ({ current: null as unknown }));
const member = vi.hoisted(() => ({ current: null as null | { user: { id: string; email: string } } }));
vi.mock("@/features/auth/infrastructure/session", () => ({ requireAllowedSession: async () => member.current }));
vi.mock("@/shared/db/get-db", () => ({ getDb: () => database.current }));

import { MAX_SUGGESTIONS_PER_DAY } from "../domain/suggestion";
import { loadMySuggestions, sendSuggestion } from "./suggestion-actions";
import { listForStaff } from "./suggestions-repository";

const as = (id: string) => {
  member.current = { user: { id, email: `${id}@example.com` } };
};

describe("suggestion actions", () => {
  let handle: DbHandle;
  const db = () => handle.db;

  beforeAll(() => {
    handle = createDb(testDatabaseUrl());
    database.current = handle.db;
  });
  afterAll(async () => {
    await handle.close();
  });
  beforeEach(async () => {
    member.current = null;
    await truncateAllTables(db());
    await db()
      .insert(schema.user)
      .values(
        ["ana", "beto"].map((id) => ({
          id,
          name: id === "ana" ? "Ana" : "",
          email: `${id}@example.com`,
          emailVerified: true,
          createdAt: new Date("2026-11-01T10:00:00Z"),
          updatedAt: new Date("2026-11-01T10:00:00Z"),
        })),
      );
  });

  it("saves the member's suggestion and answers with their own list only", async () => {
    as("beto");
    await sendSuggestion("Modo oscuro en el PDF");
    as("ana");
    const result = await sendSuggestion("  Un foro de entrevistas  ");
    expect(result.ok && result.mine.map((s) => s.body)).toEqual(["Un foro de entrevistas"]);
    const loaded = await loadMySuggestions();
    expect(loaded.ok && loaded.mine.map((s) => s.body)).toEqual(["Un foro de entrevistas"]);
    const all = await listForStaff(db());
    expect(all.map((s) => [s.email, s.name, s.body])).toEqual([
      ["ana@example.com", "Ana", "Un foro de entrevistas"],
      ["beto@example.com", "", "Modo oscuro en el PDF"],
    ]);
  });

  it("shows an admin only the suggestions of their own members", async () => {
    await db().insert(schema.allowedEmails).values([{ email: "ana@example.com", mentorEmail: "carla@example.com" }, { email: "beto@example.com" }]);
    as("ana");
    await sendSuggestion("Idea de Ana");
    as("beto");
    await sendSuggestion("Idea de Beto");
    expect((await listForStaff(db(), { mentorEmail: "carla@example.com" })).map((s) => s.body)).toEqual(["Idea de Ana"]);
    expect((await listForStaff(db())).map((s) => s.body)).toEqual(["Idea de Beto", "Idea de Ana"]);
  });

  it("refuses without a session, with empty text, and past the daily limit", async () => {
    expect(await sendSuggestion("hola")).toEqual({ ok: false, error: "unauthorized" });
    expect(await loadMySuggestions()).toEqual({ ok: false, error: "unauthorized" });
    as("ana");
    expect(await sendSuggestion("   ")).toEqual({ ok: false, error: "invalid" });
    for (let i = 0; i < MAX_SUGGESTIONS_PER_DAY; i++) await sendSuggestion(`idea ${i}`);
    expect(await sendSuggestion("una más")).toEqual({ ok: false, error: "too_many" });
    expect(await listForStaff(db())).toHaveLength(MAX_SUGGESTIONS_PER_DAY);
  });
});
