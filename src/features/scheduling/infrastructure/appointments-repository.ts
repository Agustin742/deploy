import "server-only";
import { and, asc, desc, eq, gt, inArray, lte, max, ne } from "drizzle-orm";
import { alias } from "drizzle-orm/mysql-core";
import type { Database } from "@/shared/db/client";
import { user } from "@/shared/db/schema/auth-schema";
import { appointments } from "./schema";

/** The recruiter already has a session starting at that time (unique staff + start). */
export class SlotTakenError extends Error {
  override name = "SlotTakenError";
  constructor() {
    super("That time slot is already booked");
  }
}

export interface NewAppointment {
  memberId: string;
  staffUserId: string;
  startAt: Date;
  endAt: Date;
  googleEventId: string;
  meetUrl: string;
  paymentId?: string | null;
}

export interface AppointmentRow {
  id: number;
  startAt: Date;
  endAt: Date;
  googleEventId: string;
  meetUrl: string;
  paymentId: string | null;
  member: { id: string; name: string; email: string };
  staff: { id: string; name: string; email: string };
}

/** drizzle wraps driver errors; MySQL duplicate-key is errno 1062 on the error or its cause. */
function isDuplicateKey(error: unknown): boolean {
  for (let current = error as { code?: string; errno?: number; cause?: unknown } | undefined, depth = 0; current && depth < 4; depth++) {
    if (current.code === "ER_DUP_ENTRY" || current.errno === 1062) return true;
    current = current.cause as typeof current;
  }
  return false;
}

export async function insertAppointment(db: Database, input: NewAppointment): Promise<number> {
  try {
    const [result] = await db.insert(appointments).values(input);
    return result.insertId;
  } catch (error) {
    if (isDuplicateKey(error)) throw new SlotTakenError();
    throw error;
  }
}

const staffUser = alias(user, "staff_user");

async function listWhere(db: Database, now: Date, scope?: ReturnType<typeof eq>): Promise<AppointmentRow[]> {
  const rows = await db
    .select({
      id: appointments.id,
      startAt: appointments.startAt,
      endAt: appointments.endAt,
      googleEventId: appointments.googleEventId,
      meetUrl: appointments.meetUrl,
      paymentId: appointments.paymentId,
      memberId: user.id,
      memberName: user.name,
      memberEmail: user.email,
      staffId: staffUser.id,
      staffName: staffUser.name,
      staffEmail: staffUser.email,
    })
    .from(appointments)
    .innerJoin(user, eq(user.id, appointments.memberId))
    .innerJoin(staffUser, eq(staffUser.id, appointments.staffUserId))
    // "Upcoming" means not over yet: a session in progress still shows.
    .where(scope ? and(gt(appointments.endAt, now), scope) : gt(appointments.endAt, now))
    .orderBy(asc(appointments.startAt));
  return rows.map((r) => ({
    id: r.id,
    startAt: r.startAt,
    endAt: r.endAt,
    googleEventId: r.googleEventId,
    meetUrl: r.meetUrl,
    paymentId: r.paymentId,
    member: { id: r.memberId, name: r.memberName, email: r.memberEmail },
    staff: { id: r.staffId, name: r.staffName, email: r.staffEmail },
  }));
}

export const listUpcomingByMember = (db: Database, memberId: string, now: Date) =>
  listWhere(db, now, eq(appointments.memberId, memberId));

export const listUpcomingByStaff = (db: Database, staffUserId: string, now: Date) =>
  listWhere(db, now, eq(appointments.staffUserId, staffUserId));

export const listAllUpcoming = (db: Database, now: Date) => listWhere(db, now);

export async function findAppointment(db: Database, id: number): Promise<AppointmentRow | null> {
  const [row] = (await listWhere(db, new Date(0), eq(appointments.id, id))).slice(0, 1);
  return row ?? null;
}

/** Member who has the recruiter's session starting at that time, or null when it is free again. */
export async function findHolder(db: Database, staffUserId: string, startAt: Date): Promise<string | null> {
  const [row] = await db
    .select({ memberId: appointments.memberId })
    .from(appointments)
    .where(and(eq(appointments.staffUserId, staffUserId), eq(appointments.startAt, startAt)))
    .limit(1);
  return row?.memberId ?? null;
}

export async function deleteAppointment(db: Database, id: number): Promise<void> {
  await db.delete(appointments).where(eq(appointments.id, id));
}

/** Follows a session moved in Google Calendar. */
export async function updateAppointmentTimes(db: Database, id: number, startAt: Date, endAt: Date): Promise<void> {
  try {
    await db.update(appointments).set({ startAt, endAt }).where(eq(appointments.id, id));
  } catch (error) {
    if (isDuplicateKey(error)) throw new SlotTakenError();
    throw error;
  }
}

/** When each member's latest past session started (sessions that already ended), for the "offer a session" list. */
export async function lastSessionByMember(db: Database, memberIds: string[], now: Date): Promise<Map<string, Date>> {
  if (!memberIds.length) return new Map();
  const rows = await db
    .select({ memberId: appointments.memberId, at: max(appointments.startAt) })
    .from(appointments)
    .where(and(inArray(appointments.memberId, memberIds), lte(appointments.endAt, now)))
    .groupBy(appointments.memberId);
  return new Map(rows.filter((r) => r.at).map((r) => [r.memberId, new Date(r.at as Date | string)]));
}

/** How many past sessions a member's Agenda lists. */
export const PAST_SESSIONS_SHOWN = 12;

export interface PastAppointment {
  id: number;
  startAt: Date;
  staffName: string;
  staffEmail: string;
}

/** A member's sessions that already ended, newest first; bookings Google never confirmed are left out. */
export async function listPastByMember(db: Database, memberId: string, now: Date): Promise<PastAppointment[]> {
  return db
    .select({ id: appointments.id, startAt: appointments.startAt, staffName: staffUser.name, staffEmail: staffUser.email })
    .from(appointments)
    .innerJoin(staffUser, eq(staffUser.id, appointments.staffUserId))
    .where(and(eq(appointments.memberId, memberId), lte(appointments.endAt, now), ne(appointments.googleEventId, "")))
    .orderBy(desc(appointments.startAt))
    .limit(PAST_SESSIONS_SHOWN);
}
