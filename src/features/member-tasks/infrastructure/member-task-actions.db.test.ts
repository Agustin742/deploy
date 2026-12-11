import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createDb, type DbHandle } from "@/shared/db/client";
import * as schema from "@/shared/db/schema";
import { testDatabaseUrl, truncateAllTables } from "@/shared/db/testing/test-db";

const database = vi.hoisted(() => ({ current: null as unknown }));
const member = vi.hoisted(() => ({ current: null as null | { user: { id: string; email: string } } }));
vi.mock("@/features/auth/infrastructure/session", () => ({ requireAllowedSession: async () => member.current }));
vi.mock("@/shared/db/get-db", () => ({ getDb: () => database.current }));

import { completeMyTask, loadMyTasks, reopenMyTask, tickMyTaskStep } from "./member-task-actions";
import { insertTask, listTasks } from "./tasks-repository";

const as = (id: string) => {
  member.current = { user: { id, email: `${id}@example.com` } };
};

describe("member task actions", () => {
  let handle: DbHandle;
  const db = () => handle.db;
  let taskId: number;
  let plainId: number;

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
          name: id,
          email: `${id}@example.com`,
          emailVerified: true,
          createdAt: new Date("2026-11-01T10:00:00Z"),
          updatedAt: new Date("2026-11-01T10:00:00Z"),
        })),
      );
    const steps = [
      { id: "a", text: "Elegir a quiénes", done: false },
      { id: "b", text: "Escribirles", done: false },
    ];
    await insertTask(db(), { memberId: "ana", authorEmail: "carla@example.com", title: "Hablar con 5 personas", description: "", wantsDeliverable: true, steps });
    await insertTask(db(), { memberId: "ana", authorEmail: "carla@example.com", title: "Actualizar el titular", description: "", wantsDeliverable: false, steps: [] });
    const tasks = await listTasks(db(), "ana");
    taskId = tasks.find((t) => t.title === "Hablar con 5 personas")!.id;
    plainId = tasks.find((t) => t.title === "Actualizar el titular")!.id;
  });

  it("lists only the member's own tasks", async () => {
    as("ana");
    const mine = await loadMyTasks();
    expect(mine.ok && mine.tasks.map((t) => t.title).sort()).toEqual(["Actualizar el titular", "Hablar con 5 personas"]);
    as("beto");
    expect(await loadMyTasks()).toEqual({ ok: true, tasks: [] });
  });

  it("ticks and unticks a step, and the companion's list shows it", async () => {
    as("ana");
    await tickMyTaskStep(taskId, "a", true);
    let [task] = (await listTasks(db(), "ana")).filter((t) => t.id === taskId);
    expect(task.steps.map((s) => s.done)).toEqual([true, false]);
    await tickMyTaskStep(taskId, "a", false);
    [task] = (await listTasks(db(), "ana")).filter((t) => t.id === taskId);
    expect(task.steps.map((s) => s.done)).toEqual([false, false]);
    expect(await tickMyTaskStep(taskId, "zz", true)).toEqual({ ok: false, error: "not_found" });
  });

  it("asks for the deliverable when the task wants one, then marks it done and can reopen it", async () => {
    as("ana");
    expect(await completeMyTask(taskId, "  ")).toEqual({ ok: false, error: "missing_deliverable" });
    const done = await completeMyTask(taskId, " https://linkedin.com/in/ana ");
    const task = done.ok ? done.tasks.find((t) => t.id === taskId) : undefined;
    expect(task?.deliverable).toBe("https://linkedin.com/in/ana");
    expect(task?.doneAt).not.toBeNull();
    const reopened = await reopenMyTask(taskId);
    expect(reopened.ok && reopened.tasks.find((t) => t.id === taskId)?.doneAt).toBeNull();
    const plain = await completeMyTask(plainId, "");
    expect(plain.ok && plain.tasks.find((t) => t.id === plainId)?.doneAt).not.toBeNull();
  });

  it("refuses another member and anonymous callers without touching the task", async () => {
    as("beto");
    expect(await tickMyTaskStep(taskId, "a", true)).toEqual({ ok: false, error: "forbidden" });
    expect(await completeMyTask(taskId, "hola")).toEqual({ ok: false, error: "forbidden" });
    expect(await reopenMyTask(taskId)).toEqual({ ok: false, error: "forbidden" });
    member.current = null;
    expect(await loadMyTasks()).toEqual({ ok: false, error: "forbidden" });
    const [task] = (await listTasks(db(), "ana")).filter((t) => t.id === taskId);
    expect(task.steps.every((s) => !s.done)).toBe(true);
    expect(task.doneAt).toBeNull();
  });
});
