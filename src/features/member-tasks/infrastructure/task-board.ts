import "server-only";
import { inArray, sql } from "drizzle-orm";
import { listMembers, type MemberScope } from "@/features/admin-metrics/infrastructure/metrics-repository";
import type { Database } from "@/shared/db/client";
import type { BoardMember } from "../ui/task-board-view";
import { memberTasks } from "./schema";

/** The members in the scope, by name, with how many tasks they have pending and done. */
export async function readTaskBoard(db: Database, scope: MemberScope): Promise<BoardMember[]> {
  const members = await listMembers(db, scope);
  if (members.length === 0) return [];
  const counts = await db
    .select({
      memberId: memberTasks.memberId,
      pending: sql<number>`sum(case when ${memberTasks.doneAt} is null then 1 else 0 end)`.mapWith(Number),
      done: sql<number>`sum(case when ${memberTasks.doneAt} is null then 0 else 1 end)`.mapWith(Number),
    })
    .from(memberTasks)
    .where(inArray(memberTasks.memberId, members.map((m) => m.id)))
    .groupBy(memberTasks.memberId);
  const byMember = new Map(counts.map((c) => [c.memberId, c]));
  return members.map((m) => ({ ...m, pending: byMember.get(m.id)?.pending ?? 0, done: byMember.get(m.id)?.done ?? 0 }));
}
