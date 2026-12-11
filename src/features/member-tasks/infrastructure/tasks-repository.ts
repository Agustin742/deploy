import { and, desc, eq, isNull } from "drizzle-orm";
import type { Database } from "@/shared/db/client";
import { parseSteps, type TaskStep, type TaskView } from "../domain/task";
import type { PendingTask } from "../domain/task-alerts";
import { memberTasks } from "./schema";

type Row = typeof memberTasks.$inferSelect;

const toView = (r: Row): TaskView => ({
  id: r.id,
  title: r.title,
  description: r.description,
  wantsDeliverable: r.wantsDeliverable,
  steps: parseSteps(r.steps),
  deliverable: r.deliverable,
  doneAt: r.doneAt ? r.doneAt.toISOString() : null,
  createdAt: r.createdAt.toISOString(),
  authorEmail: r.authorEmail,
});

/** A member's tasks: pending first, then done; newest first inside each group. */
export async function listTasks(db: Database, memberId: string): Promise<TaskView[]> {
  const rows = await db.select().from(memberTasks).where(eq(memberTasks.memberId, memberId)).orderBy(desc(memberTasks.createdAt), desc(memberTasks.id));
  const views = rows.map(toView);
  return [...views.filter((t) => !t.doneAt), ...views.filter((t) => t.doneAt)];
}

export async function findTask(db: Database, id: number): Promise<{ memberId: string; steps: TaskStep[]; wantsDeliverable: boolean } | null> {
  const [row] = await db
    .select({ memberId: memberTasks.memberId, steps: memberTasks.steps, wantsDeliverable: memberTasks.wantsDeliverable })
    .from(memberTasks)
    .where(eq(memberTasks.id, id))
    .limit(1);
  return row ? { memberId: row.memberId, steps: parseSteps(row.steps), wantsDeliverable: row.wantsDeliverable } : null;
}

export async function insertTask(
  db: Database,
  task: { memberId: string; authorEmail: string; title: string; description: string; wantsDeliverable: boolean; steps: TaskStep[] },
) {
  await db.insert(memberTasks).values({ ...task, steps: JSON.stringify(task.steps) });
}

export async function updateTask(
  db: Database,
  id: number,
  patch: Partial<{ title: string; description: string; wantsDeliverable: boolean; steps: TaskStep[]; deliverable: string; doneAt: Date | null }>,
) {
  const { steps, ...rest } = patch;
  await db
    .update(memberTasks)
    .set({ ...rest, ...(steps ? { steps: JSON.stringify(steps) } : {}), updatedAt: new Date() })
    .where(eq(memberTasks.id, id));
}

/** The member's pending tasks, oldest first, as the daily email needs them. */
export async function pendingTasks(db: Database, memberId: string): Promise<PendingTask[]> {
  return db
    .select({ id: memberTasks.id, title: memberTasks.title, updatedAt: memberTasks.updatedAt })
    .from(memberTasks)
    .where(and(eq(memberTasks.memberId, memberId), isNull(memberTasks.doneAt)))
    .orderBy(memberTasks.createdAt, memberTasks.id);
}

export async function deleteTask(db: Database, id: number) {
  await db.delete(memberTasks).where(eq(memberTasks.id, id));
}
