import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createDb, type DbHandle } from "@/shared/db/client";
import * as schema from "@/shared/db/schema";
import { testDatabaseUrl, truncateAllTables } from "@/shared/db/testing/test-db";

type Staff = { session: { user: { email: string } }; role: "owner" | "admin" };
const staff = vi.hoisted(() => ({ current: null as null | Staff }));
const database = vi.hoisted(() => ({ current: null as unknown }));
vi.mock("@/features/auth/infrastructure/session", () => ({ requireStaffSession: async () => staff.current }));
vi.mock("@/shared/db/get-db", () => ({ getDb: () => database.current }));

import { createMemberTask, deleteMemberTask, updateMemberTask } from "./staff-task-actions";
import { listTasks } from "./tasks-repository";
import { readTaskBoard } from "./task-board";

const as = (email: string, role: Staff["role"]) => {
  staff.current = { session: { user: { email } }, role };
};

const input = (patch: Record<string, unknown> = {}) => ({
  title: "Hablar con 5 personas",
  description: "De tu red, sobre roles de QA",
  wantsDeliverable: true,
  steps: [{ text: "Elegir a quiénes" }, { text: "Escribirles" }],
  ...patch,
});

describe("staff task actions", () => {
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
    await truncateAllTables(db());
    await db()
      .insert(schema.user)
      .values(
        ["ana", "beto", "carla", "dario"].map((id) => ({
          id,
          name: id,
          email: `${id}@example.com`,
          emailVerified: true,
          createdAt: new Date("2026-11-01T10:00:00Z"),
          updatedAt: new Date("2026-11-01T10:00:00Z"),
        })),
      );
    await db()
      .insert(schema.allowedEmails)
      .values([
        { email: "ana@example.com", mentorEmail: "carla@example.com" },
        { email: "beto@example.com" },
        { email: "carla@example.com", role: "admin" },
        { email: "dario@example.com", role: "admin" },
      ]);
  });

  it("lists the members a companion follows with their pending and done tasks", async () => {
    as("carla@example.com", "admin");
    await createMemberTask("ana", input());
    await createMemberTask("ana", input());
    await db().update(schema.memberTasks).set({ doneAt: new Date("2026-12-11T12:00:00Z") }).where(eq(schema.memberTasks.title, "Hablar con 5 personas")).limit(1);
    const owners = ["owner@example.com"];
    expect(await readTaskBoard(db(), { owners, mentorEmail: "carla@example.com" })).toEqual([
      { id: "ana", name: "ana", email: "ana@example.com", pending: 1, done: 1 },
    ]);
    expect(await readTaskBoard(db(), { owners, mentorEmail: "dario@example.com" })).toEqual([]);
    expect(await readTaskBoard(db(), { owners })).toEqual([
      { id: "ana", name: "ana", email: "ana@example.com", pending: 1, done: 1 },
      { id: "beto", name: "beto", email: "beto@example.com", pending: 0, done: 0 },
    ]);
  });

  it("lets the member's admin create a task with its checklist unticked", async () => {
    as("carla@example.com", "admin");
    const result = await createMemberTask("ana", input());
    expect(result.ok).toBe(true);
    const [task] = await listTasks(db(), "ana");
    expect(task).toMatchObject({ title: "Hablar con 5 personas", wantsDeliverable: true, deliverable: "", doneAt: null, authorEmail: "carla@example.com" });
    expect(task.steps.map((s) => [s.text, s.done])).toEqual([
      ["Elegir a quiénes", false],
      ["Escribirles", false],
    ]);
  });

  it("lets the owner give tasks to any member, and refuses other admins and anonymous callers", async () => {
    as("owner@example.com", "owner");
    expect((await createMemberTask("beto", input())).ok).toBe(true);
    as("dario@example.com", "admin");
    expect(await createMemberTask("ana", input())).toEqual({ ok: false, error: "forbidden" });
    staff.current = null;
    expect(await createMemberTask("ana", input())).toEqual({ ok: false, error: "forbidden" });
    expect(await listTasks(db(), "ana")).toEqual([]);
  });

  it("refuses an empty title without saving", async () => {
    as("carla@example.com", "admin");
    expect(await createMemberTask("ana", input({ title: "  " }))).toEqual({ ok: false, error: "invalid_title" });
    expect(await listTasks(db(), "ana")).toEqual([]);
  });

  it("edits the task keeping the ticks the member made on the steps that stay", async () => {
    as("carla@example.com", "admin");
    await createMemberTask("ana", input());
    const [created] = await listTasks(db(), "ana");
    const [first, second] = created.steps;
    // The member ticked the first step.
    await db()
      .update(schema.memberTasks)
      .set({ steps: JSON.stringify([{ ...first, done: true }, second]) })
      .where(eq(schema.memberTasks.id, created.id));
    const result = await updateMemberTask(created.id, input({ title: "Hablar con 3 personas", steps: [{ id: first.id, text: "Elegir a 3" }, { text: "Agendar café" }] }));
    expect(result.ok && result.tasks[0].title).toBe("Hablar con 3 personas");
    const [edited] = await listTasks(db(), "ana");
    expect(edited.steps.map((s) => [s.text, s.done])).toEqual([
      ["Elegir a 3", true],
      ["Agendar café", false],
    ]);
  });

  it("deletes a task, and answers forbidden for another admin or an unknown id", async () => {
    as("carla@example.com", "admin");
    await createMemberTask("ana", input());
    const [task] = await listTasks(db(), "ana");
    as("dario@example.com", "admin");
    expect(await deleteMemberTask(task.id)).toEqual({ ok: false, error: "forbidden" });
    expect(await updateMemberTask(task.id, input({ title: "Otra" }))).toEqual({ ok: false, error: "forbidden" });
    expect(await deleteMemberTask(999_999)).toEqual({ ok: false, error: "forbidden" });
    as("carla@example.com", "admin");
    expect(await deleteMemberTask(task.id)).toEqual({ ok: true, tasks: [] });
  });
});
