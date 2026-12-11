"use server";

import { requireAllowedSession } from "@/features/auth/infrastructure/session";
import type { Database } from "@/shared/db/client";
import { getDb } from "@/shared/db/get-db";
import { tickStep, validateDeliverable, type TaskError, type TaskResult } from "../domain/task";
import { findTask, listTasks, updateTask } from "./tasks-repository";

/**
 * What the member does with their own tasks. Server actions are public endpoints: the member comes from
 * the session, never from arguments, and a task of anyone else answers like an unknown one. Each answers
 * with the member's fresh task list.
 */
const forbidden: TaskResult = { ok: false, error: "forbidden" };

type Found = NonNullable<Awaited<ReturnType<typeof findTask>>>;

async function onOwnTask(taskId: unknown, run: (db: Database, task: Found) => Promise<TaskError | void>): Promise<TaskResult> {
  const session = await requireAllowedSession();
  if (!session || typeof taskId !== "number" || !Number.isSafeInteger(taskId)) return forbidden;
  try {
    const db = getDb();
    const task = await findTask(db, taskId);
    if (!task || task.memberId !== session.user.id) return forbidden;
    const error = await run(db, task);
    if (error) return { ok: false, error };
    return { ok: true, tasks: await listTasks(db, session.user.id) };
  } catch (error) {
    console.error("Member task update failed", error);
    return { ok: false, error: "failed" };
  }
}

export async function loadMyTasks(): Promise<TaskResult> {
  const session = await requireAllowedSession();
  if (!session) return forbidden;
  try {
    return { ok: true, tasks: await listTasks(getDb(), session.user.id) };
  } catch (error) {
    console.error("Loading member tasks failed", error);
    return { ok: false, error: "failed" };
  }
}

/** Ticks or unticks one checklist step. */
export async function tickMyTaskStep(taskId: number, stepId: string, done: boolean): Promise<TaskResult> {
  return onOwnTask(taskId, async (db, task) => {
    if (typeof stepId !== "string" || typeof done !== "boolean") return "not_found";
    const steps = tickStep(task.steps, stepId, done);
    // The companion may have removed the step meanwhile: the fresh list shows it.
    if (!steps) return "not_found";
    await updateTask(db, taskId, { steps });
  });
}

/** Marks the task done, with the deliverable (a text or a link) when the task asks for one. */
export async function completeMyTask(taskId: number, deliverable: string): Promise<TaskResult> {
  return onOwnTask(taskId, async (db, task) => {
    const value = validateDeliverable(deliverable, task.wantsDeliverable);
    if (value === "missing_deliverable") return value;
    await updateTask(db, taskId, { deliverable: value, doneAt: new Date() });
  });
}

/** Back to pending; the deliverable stays so the member can fix it. */
export async function reopenMyTask(taskId: number): Promise<TaskResult> {
  return onOwnTask(taskId, async (db) => {
    await updateTask(db, taskId, { doneAt: null });
  });
}
