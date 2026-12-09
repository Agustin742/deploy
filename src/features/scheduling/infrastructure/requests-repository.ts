import "server-only";
import { and, desc, eq, gt, lt, ne } from "drizzle-orm";
import { alias } from "drizzle-orm/mysql-core";
import type { Database } from "@/shared/db/client";
import { user } from "@/shared/db/schema/auth-schema";
import { sessionRequests } from "./schema";

export type RequestStatus = "pending" | "declined" | "unavailable";

export interface NewRequest {
  memberId: string;
  staffUserId: string;
  startAt: Date;
  endAt: Date;
}

export interface RequestRow {
  id: number;
  startAt: Date;
  endAt: Date;
  status: RequestStatus;
  member: { id: string; name: string; email: string };
  staff: { id: string; name: string; email: string };
}

export async function insertRequest(db: Database, input: NewRequest): Promise<number> {
  const [result] = await db.insert(sessionRequests).values({ ...input, status: "pending" });
  return result.insertId;
}

const staffUser = alias(user, "staff_user");

/** Requests for a time that has not started yet, newest first. */
async function listWhere(db: Database, now: Date, scope?: ReturnType<typeof eq>): Promise<RequestRow[]> {
  const rows = await db
    .select({
      id: sessionRequests.id,
      startAt: sessionRequests.startAt,
      endAt: sessionRequests.endAt,
      status: sessionRequests.status,
      memberId: user.id,
      memberName: user.name,
      memberEmail: user.email,
      staffId: staffUser.id,
      staffName: staffUser.name,
      staffEmail: staffUser.email,
    })
    .from(sessionRequests)
    .innerJoin(user, eq(user.id, sessionRequests.memberId))
    .innerJoin(staffUser, eq(staffUser.id, sessionRequests.staffUserId))
    .where(scope ? and(gt(sessionRequests.startAt, now), scope) : gt(sessionRequests.startAt, now))
    .orderBy(desc(sessionRequests.id));
  return rows.map((r) => ({
    id: r.id,
    startAt: r.startAt,
    endAt: r.endAt,
    status: r.status as RequestStatus,
    member: { id: r.memberId, name: r.memberName, email: r.memberEmail },
    staff: { id: r.staffId, name: r.staffName, email: r.staffEmail },
  }));
}

/** A member's requests whose time is still ahead, newest first. */
export const listRequestsByMember = (db: Database, memberId: string, now: Date) => listWhere(db, now, eq(sessionRequests.memberId, memberId));

/** Pending requests still ahead, soonest first: all of them, or those held with one recruiter. */
export async function listPendingRequests(db: Database, now: Date, staffUserId?: string): Promise<RequestRow[]> {
  const rows = await listWhere(
    db,
    now,
    staffUserId ? and(eq(sessionRequests.status, "pending"), eq(sessionRequests.staffUserId, staffUserId)) : eq(sessionRequests.status, "pending"),
  );
  return rows.sort((a, b) => a.startAt.getTime() - b.startAt.getTime() || a.id - b.id);
}

export async function findRequest(db: Database, id: number): Promise<RequestRow | null> {
  const [row] = await listWhere(db, new Date(0), eq(sessionRequests.id, id));
  return row ?? null;
}

export async function setRequestStatus(db: Database, id: number, status: RequestStatus): Promise<void> {
  await db.update(sessionRequests).set({ status }).where(eq(sessionRequests.id, id));
}

export async function deleteRequest(db: Database, id: number): Promise<void> {
  await db.delete(sessionRequests).where(eq(sessionRequests.id, id));
}

/** Removes a member's answered requests: a new request replaces their notices. */
export async function deleteClosedRequests(db: Database, memberId: string): Promise<void> {
  await db.delete(sessionRequests).where(and(eq(sessionRequests.memberId, memberId), ne(sessionRequests.status, "pending")));
}

/** Closes the recruiter's other pending requests that overlap a time just given to someone. */
export async function closeOverlappingRequests(db: Database, staffUserId: string, startAt: Date, endAt: Date): Promise<void> {
  await db
    .update(sessionRequests)
    .set({ status: "unavailable" })
    .where(
      and(
        eq(sessionRequests.staffUserId, staffUserId),
        eq(sessionRequests.status, "pending"),
        lt(sessionRequests.startAt, endAt),
        gt(sessionRequests.endAt, startAt),
      ),
    );
}
