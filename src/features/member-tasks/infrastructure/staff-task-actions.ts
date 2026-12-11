"use server";

import { randomUUID } from "node:crypto";
import { normalizeEmail } from "@/features/access/domain/email";
import type { Actor } from "@/features/access/domain/role";
import { readOwnerEmails } from "@/features/access/infrastructure/owner-env";
import { isMemberInScope, scopeFor } from "@/features/admin-metrics/infrastructure/metrics-repository";
import { requireStaffSession } from "@/features/auth/infrastructure/session";
import type { Database } from "@/shared/db/client";
import { getDb } from "@/shared/db/get-db";
import { mergeSteps, validateTaskInput, type TaskError, type TaskResult } from "../domain/task";
import { deleteTask, findTask, insertTask, listTasks, updateTask } from "./tasks-repository";

/**
 * What the companion does with a member's tasks. Server actions are public endpoints: the role comes from
 * the session, and every change first checks that the member is one the caller follows (owners: anyone,
 * admins: their own members). Each answers with the member's fresh task list.
 */
const forbidden: TaskResult = { ok: false, error: "forbidden" };
const newStepId = () => randomUUID().slice(0, 8);

async function currentActor(): Promise<Actor | null> {
  const staff = await requireStaffSession();
  return staff ? { email: normalizeEmail(staff.session.user.email), role: staff.role } : null;
}

async function respond(actor: Actor, memberId: string, run: (db: Database) => Promise<TaskError | void>): Promise<TaskResult> {
  try {
    const db = getDb();
    if (!(await isMemberInScope(db, scopeFor(actor, readOwnerEmails()), memberId))) return forbidden;
    const error = await run(db);
    if (error) return { ok: false, error };
    return { ok: true, tasks: await listTasks(db, memberId) };
  } catch (error) {
    console.error("Member task action failed", error);
    return { ok: false, error: "failed" };
  }
}

/** The task's member, or a forbidden answer: an unknown id answers like a forbidden one, so ids reveal nothing. */
async function taskOwner(taskId: unknown): Promise<{ memberId: string } | TaskResult> {
  if (typeof taskId !== "number" || !Number.isSafeInteger(taskId)) return forbidden;
  try {
    const task = await findTask(getDb(), taskId);
    return task ? { memberId: task.memberId } : forbidden;
  } catch (error) {
    console.error("Member task lookup failed", error);
    return { ok: false, error: "failed" };
  }
}

export async function createMemberTask(memberId: string, input: unknown): Promise<TaskResult> {
  // Authorization first: a caller without access learns nothing about validation.
  const actor = await currentActor();
  if (!actor || typeof memberId !== "string") return forbidden;
  return respond(actor, memberId, async (db) => {
    const task = validateTaskInput(input);
    if (typeof task === "string") return task;
    const steps = task.steps.map((s) => ({ id: newStepId(), text: s.text, done: false }));
    await insertTask(db, { memberId, authorEmail: actor.email, ...task, steps });
  });
}

export async function updateMemberTask(taskId: number, input: unknown): Promise<TaskResult> {
  const actor = await currentActor();
  if (!actor) return forbidden;
  const owner = await taskOwner(taskId);
  if ("ok" in owner) return owner;
  return respond(actor, owner.memberId, async (db) => {
    const task = validateTaskInput(input);
    if (typeof task === "string") return task;
    // Re-read inside the scope check so the ticks merged are the latest the member saved.
    const current = await findTask(db, taskId);
    if (!current) return "not_found";
    await updateTask(db, taskId, { ...task, steps: mergeSteps(current.steps, task.steps, newStepId) });
  });
}

export async function deleteMemberTask(taskId: number): Promise<TaskResult> {
  const actor = await currentActor();
  if (!actor) return forbidden;
  const owner = await taskOwner(taskId);
  if ("ok" in owner) return owner;
  return respond(actor, owner.memberId, async (db) => {
    await deleteTask(db, taskId);
  });
}
