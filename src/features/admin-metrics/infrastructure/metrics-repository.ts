import { and, asc, eq, inArray, isNull, max, ne, notInArray, or, sql, type SQL } from "drizzle-orm";
import { activityEvents } from "@/features/activity/infrastructure/schema";
import { allowedEmails } from "@/features/access/infrastructure/schema";
import { normalizeEmail } from "@/features/access/domain/email";
import { applications } from "@/features/applications/infrastructure/schema";
import { profiles } from "@/features/profile/infrastructure/schema";
import { loadState } from "@/features/state/infrastructure/state-repository";
import type { Database } from "@/shared/db/client";
import { session, user } from "@/shared/db/schema/auth-schema";
import type { OverviewInput } from "../domain/overview";
import type { AdminRow } from "../domain/team";
import type { MemberEvent } from "../domain/user-detail";
import type { AppState } from "@/features/state/domain/types";
import type { Actor } from "@/features/access/domain/role";

/**
 * Whose members to read. Owners are never members; with `mentorEmail` (an admin looking at the panel),
 * only the members that admin follows.
 */
export interface MemberScope {
  owners: string[];
  mentorEmail?: string;
}

/**
 * Members are users who are neither an owner nor an admin. A user without an allowlist row (access
 * removed) still counts for owners, never for an admin, since only the row says who follows them.
 */
function memberCondition({ owners, mentorEmail }: MemberScope): SQL | undefined {
  return and(
    owners.length ? notInArray(user.email, owners) : undefined,
    or(isNull(allowedEmails.role), ne(allowedEmails.role, "admin")),
    mentorEmail ? eq(allowedEmails.mentorEmail, normalizeEmail(mentorEmail)) : undefined,
  );
}

/** The members a staff user may see: owners everyone, an admin only the members they follow. */
export function scopeFor(actor: Actor, owners: string[]): MemberScope {
  return actor.role === "admin" ? { owners, mentorEmail: normalizeEmail(actor.email) } : { owners };
}

/** Whether `userId` is a member inside the scope (false for unknown users, owners and admins). */
export async function isMemberInScope(db: Database, scope: MemberScope, userId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: user.id })
    .from(user)
    .leftJoin(allowedEmails, eq(allowedEmails.email, user.email))
    .where(and(eq(user.id, userId), memberCondition(scope)))
    .limit(1);
  return Boolean(row);
}

/** The members in the scope, by name: who a companion can give tasks to. */
export async function listMembers(db: Database, scope: MemberScope): Promise<{ id: string; name: string; email: string }[]> {
  return db
    .select({ id: user.id, name: user.name, email: user.email })
    .from(user)
    .leftJoin(allowedEmails, eq(allowedEmails.email, user.email))
    .where(memberCondition(scope))
    .orderBy(asc(user.name), asc(user.email));
}

/**
 * Rows for the program overview. Reads only category-like columns (dates, source, status, event type):
 * no CV, job description, note or report text leaves the database. Unscoped, applications and events of
 * every user come back and the overview keeps the members' own; scoped to an admin, only their members'.
 */
export async function readOverviewInput(db: Database, scope: MemberScope): Promise<OverviewInput> {
  const members = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      joinedAt: user.createdAt,
      lastSessionAt: max(session.updatedAt),
      goal: sql<number>`coalesce(${profiles.goal}, 0)`.mapWith(Number),
      mentorEmail: allowedEmails.mentorEmail,
    })
    .from(user)
    .leftJoin(allowedEmails, eq(allowedEmails.email, user.email))
    .leftJoin(session, eq(session.userId, user.id))
    .leftJoin(profiles, eq(profiles.userId, user.id))
    .where(memberCondition(scope))
    .groupBy(user.id, user.name, user.email, user.createdAt, profiles.goal, allowedEmails.mentorEmail)
    .orderBy(asc(user.createdAt));

  const ids = members.map((m) => m.id);
  const scoped = Boolean(scope.mentorEmail);
  const [[pending], apps, events] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)`.mapWith(Number) })
      .from(allowedEmails)
      .where(
        and(
          sql`${allowedEmails.email} not in (select ${user.email} from ${user})`,
          eq(allowedEmails.role, "member"),
          scope.mentorEmail ? eq(allowedEmails.mentorEmail, normalizeEmail(scope.mentorEmail)) : undefined,
        ),
      ),
    scoped && !ids.length
      ? []
      : db
          .select({ userId: applications.userId, fecha: applications.fecha, fuente: applications.fuente, estado: applications.estado })
          .from(applications)
          .where(scoped ? inArray(applications.userId, ids) : undefined),
    scoped && !ids.length
      ? []
      : db
          .select({ userId: activityEvents.userId, type: activityEvents.type, createdAt: activityEvents.createdAt })
          .from(activityEvents)
          .where(scoped ? inArray(activityEvents.userId, ids) : undefined),
  ]);
  return {
    members: members.map((m) => ({ ...m, lastSessionAt: m.lastSessionAt ? new Date(m.lastSessionAt) : null })),
    invitedPending: pending?.count ?? 0,
    apps,
    events,
  };
}

/** Every admin, with their account once they signed up and their latest session; oldest admin first. */
export async function readAdminRows(db: Database): Promise<AdminRow[]> {
  const rows = await db
    .select({
      email: allowedEmails.email,
      userId: user.id,
      name: user.name,
      lastSessionAt: max(session.updatedAt),
    })
    .from(allowedEmails)
    .leftJoin(user, eq(user.email, allowedEmails.email))
    .leftJoin(session, eq(session.userId, user.id))
    .where(eq(allowedEmails.role, "admin"))
    .groupBy(allowedEmails.email, allowedEmails.createdAt, user.id, user.name)
    .orderBy(asc(allowedEmails.createdAt), asc(allowedEmails.email));
  return rows.map((r) => ({ ...r, lastSessionAt: r.lastSessionAt ? new Date(r.lastSessionAt) : null }));
}

export interface MemberData {
  member: { id: string; name: string; email: string; joinedAt: Date; lastSessionAt: Date | null };
  /** Read server-side to compute counts; never handed to the client as is. */
  state: AppState;
  events: MemberEvent[];
}

/** One member's state and events, or null when the id is unknown, not a member, or outside the scope. */
export async function readMemberData(db: Database, scope: MemberScope, userId: string): Promise<MemberData | null> {
  const [member] = await db
    .select({ id: user.id, name: user.name, email: user.email, joinedAt: user.createdAt })
    .from(user)
    .leftJoin(allowedEmails, eq(allowedEmails.email, user.email))
    .where(and(eq(user.id, userId), memberCondition(scope)))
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
