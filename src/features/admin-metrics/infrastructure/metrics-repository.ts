import { and, asc, eq, max, notInArray, sql } from "drizzle-orm";
import { activityEvents } from "@/features/activity/infrastructure/schema";
import { allowedEmails } from "@/features/access/infrastructure/schema";
import { applications } from "@/features/applications/infrastructure/schema";
import { profiles } from "@/features/profile/infrastructure/schema";
import { loadState } from "@/features/state/infrastructure/state-repository";
import type { Database } from "@/shared/db/client";
import { session, user } from "@/shared/db/schema/auth-schema";
import type { OverviewInput } from "../domain/overview";
import type { MemberEvent } from "../domain/user-detail";
import type { AppState } from "@/features/state/domain/types";

/** Everything but owners: an empty list would make `not in ()` invalid SQL. */
const notOwner = (owners: string[]) => (owners.length ? notInArray(user.email, owners) : undefined);

/**
 * Rows for the program overview. Reads only category-like columns (dates, source, status, event type):
 * no CV, job description, note or report text leaves the database.
 */
export async function readOverviewInput(db: Database, owners: string[]): Promise<OverviewInput> {
  const [members, [pending], apps, events] = await Promise.all([
    db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        joinedAt: user.createdAt,
        lastSessionAt: max(session.updatedAt),
        goal: sql<number>`coalesce(${profiles.goal}, 0)`.mapWith(Number),
      })
      .from(user)
      .leftJoin(session, eq(session.userId, user.id))
      .leftJoin(profiles, eq(profiles.userId, user.id))
      .where(notOwner(owners))
      .groupBy(user.id, user.name, user.email, user.createdAt, profiles.goal)
      .orderBy(asc(user.createdAt)),
    db
      .select({ count: sql<number>`count(*)`.mapWith(Number) })
      .from(allowedEmails)
      .where(sql`${allowedEmails.email} not in (select ${user.email} from ${user})`),
    db
      .select({ userId: applications.userId, fecha: applications.fecha, fuente: applications.fuente, estado: applications.estado })
      .from(applications),
    db.select({ userId: activityEvents.userId, type: activityEvents.type, createdAt: activityEvents.createdAt }).from(activityEvents),
  ]);
  return {
    members: members.map((m) => ({ ...m, lastSessionAt: m.lastSessionAt ? new Date(m.lastSessionAt) : null })),
    invitedPending: pending?.count ?? 0,
    apps,
    events,
  };
}

export interface MemberData {
  member: { id: string; name: string; email: string; joinedAt: Date; lastSessionAt: Date | null };
  /** Read server-side to compute counts; never handed to the client as is. */
  state: AppState;
  events: MemberEvent[];
}

/** One member's state and events, or null when the id is unknown or belongs to an owner. */
export async function readMemberData(db: Database, owners: string[], userId: string): Promise<MemberData | null> {
  const [member] = await db
    .select({ id: user.id, name: user.name, email: user.email, joinedAt: user.createdAt })
    .from(user)
    .where(and(eq(user.id, userId), notOwner(owners)))
    .limit(1);
  if (!member) return null;
  const [state, events, [lastSession]] = await Promise.all([
    loadState(db, userId),
    db
      .select({ type: activityEvents.type, createdAt: activityEvents.createdAt })
      .from(activityEvents)
      .where(eq(activityEvents.userId, userId)),
    db.select({ at: max(session.updatedAt) }).from(session).where(eq(session.userId, userId)),
  ]);
  return { member: { ...member, lastSessionAt: lastSession?.at ? new Date(lastSession.at) : null }, state, events };
}
