import "server-only";
import { eq } from "drizzle-orm";
import { normalizeEmail } from "@/features/access/domain/email";
import type { StaffRole } from "@/features/access/domain/role";
import { allowedEmails } from "@/features/access/infrastructure/schema";
import { isMemberInScope, scopeFor } from "@/features/admin-metrics/infrastructure/metrics-repository";
import type { Database } from "@/shared/db/client";
import { user } from "@/shared/db/schema/auth-schema";
import { hasHours, validateAvailability, type Availability } from "../domain/availability";
import { BOOKING_WINDOW_DAYS, freeSlots, isSlotOffered } from "../domain/slots";
import {
  deleteAppointment,
  findAppointment,
  insertAppointment,
  listAllUpcoming,
  listPastByMember,
  listUpcomingByMember,
  listUpcomingByStaff,
  SlotTakenError,
  updateAppointmentTimes,
  type AppointmentRow,
} from "../infrastructure/appointments-repository";
import { findConnectionStatus } from "../infrastructure/calendar-connection-repository";
import type * as GoogleCalendar from "../infrastructure/google-calendar";
import { readSettings } from "../infrastructure/settings-repository";
import { appointments } from "../infrastructure/schema";
import type { BookError, CancelError, MemberSession, MyBooking, Person, StaffSession } from "./booking-types";

/** Everything the service needs from the outside, so tests run it with a fake Google client. */
export interface BookingDeps {
  db: Database;
  now: () => Date;
  /** Normalized `OWNER_EMAILS`, in order. */
  ownerEmails: string[];
  /** A fresh Google access token for the recruiter, or null when they have no usable connection. */
  accessToken: (userId: string) => Promise<string | null>;
  calendar: Pick<typeof GoogleCalendar, "queryBusy" | "insertEvent" | "getEvent" | "deleteEvent">;
  newId: () => string;
}

export interface MemberRef {
  id: string;
  email: string;
  name: string;
}

export type StaffActor = { kind: "staff"; userId: string; email: string; role: StaffRole };
export type CancelActor = { kind: "member"; userId: string } | StaffActor;

const DAY_MS = 24 * 3600 * 1000;
const personOf = (p: Person): Person => ({ id: p.id, name: p.name, email: p.email });

async function userByEmail(db: Database, email: string): Promise<Person | null> {
  const [row] = await db.select({ id: user.id, name: user.name, email: user.email }).from(user).where(eq(user.email, email)).limit(1);
  return row ?? null;
}

/**
 * Who a member books with: the admin named by their allowlist row; without one, the first owner
 * (in OWNER_EMAILS order) who connected a calendar. Null when nobody can take the session.
 */
export async function mentorFor(deps: BookingDeps, member: MemberRef): Promise<Person | null> {
  const [row] = await deps.db
    .select({ mentorEmail: allowedEmails.mentorEmail })
    .from(allowedEmails)
    .where(eq(allowedEmails.email, normalizeEmail(member.email)))
    .limit(1);
  if (row?.mentorEmail) return userByEmail(deps.db, normalizeEmail(row.mentorEmail));
  for (const email of deps.ownerEmails) {
    const owner = await userByEmail(deps.db, email);
    if (owner && (await findConnectionStatus(deps.db, owner.id))) return owner;
  }
  return null;
}

async function availabilityOf(db: Database, userId: string): Promise<Availability | null> {
  const stored = validateAvailability(await readSettings(db, userId));
  return typeof stored === "string" ? null : stored;
}

const toMemberSession = (row: AppointmentRow): MemberSession => ({
  id: row.id,
  startAt: row.startAt.toISOString(),
  endAt: row.endAt.toISOString(),
  meetUrl: row.meetUrl,
  mentorName: row.staff.name || row.staff.email,
});

const toStaffSession = (row: AppointmentRow): StaffSession => ({
  id: row.id,
  startAt: row.startAt.toISOString(),
  endAt: row.endAt.toISOString(),
  meetUrl: row.meetUrl,
  member: personOf(row.member),
  recruiter: personOf(row.staff),
});

/** Busy blocks from now to the end of the booking window; throws on a Google failure. */
async function busyFrom(deps: BookingDeps, token: string, now: Date) {
  return deps.calendar.queryBusy(token, now, new Date(now.getTime() + (BOOKING_WINDOW_DAYS + 2) * DAY_MS));
}

/**
 * Compares upcoming rows with Google and returns what is still true. An event deleted or cancelled
 * in Google removes the row; one moved there moves the row. When Google cannot be reached, or a
 * recruiter's token is unusable, the rows stay as they are; the latter are reported in `disconnected`.
 */
export async function reconcile(
  deps: BookingDeps,
  rows: AppointmentRow[],
): Promise<{ rows: AppointmentRow[]; disconnected: string[] }> {
  const tokens = new Map<string, string | null | undefined>();
  const disconnected = new Set<string>();
  const kept: AppointmentRow[] = [];
  for (const row of rows) {
    // A session still being created has no event yet.
    if (!row.googleEventId) {
      kept.push(row);
      continue;
    }
    const staffId = row.staff.id;
    if (!tokens.has(staffId)) tokens.set(staffId, await deps.accessToken(staffId).catch(() => undefined));
    const token = tokens.get(staffId);
    if (token === null) disconnected.add(staffId);
    if (!token) {
      kept.push(row);
      continue;
    }
    try {
      const event = await deps.calendar.getEvent(token, row.googleEventId);
      if (!event) {
        await deleteAppointment(deps.db, row.id);
        continue;
      }
      if (event.start.getTime() !== row.startAt.getTime() || event.end.getTime() !== row.endAt.getTime()) {
        await updateAppointmentTimes(deps.db, row.id, event.start, event.end);
        kept.push({ ...row, startAt: event.start, endAt: event.end });
        continue;
      }
    } catch (error) {
      if (!(error instanceof SlotTakenError)) console.error("Reconciling a session with Google failed", error);
    }
    kept.push(row);
  }
  return { rows: kept, disconnected: [...disconnected] };
}

/** The member's Agenda tab: their mentor, whether booking is open, their next session and the free slots. */
export async function bookingState(deps: BookingDeps, member: MemberRef): Promise<MyBooking> {
  const now = deps.now();
  const [mentor, upcoming, pastRows] = await Promise.all([
    mentorFor(deps, member),
    listUpcomingByMember(deps.db, member.id, now).then((rows) => reconcile(deps, rows)),
    listPastByMember(deps.db, member.id, now),
  ]);
  const next = upcoming.rows[0] ? toMemberSession(upcoming.rows[0]) : null;
  const past = pastRows.map((r) => ({ id: r.id, startAt: r.startAt.toISOString(), mentorName: r.staffName || r.staffEmail }));
  if (!mentor) return { mentor: null, ready: false, next, slots: [], past };

  const availability = await availabilityOf(deps.db, mentor.id);
  const connected = Boolean(await findConnectionStatus(deps.db, mentor.id));
  const ready = connected && availability !== null && hasHours(availability);
  const view = { name: mentor.name || mentor.email };
  if (!ready || !availability || next) return { mentor: view, ready, next, slots: [], past };

  const token = await deps.accessToken(mentor.id);
  if (!token) return { mentor: view, ready: false, next, slots: [], past };
  const slots = freeSlots(availability, await busyFrom(deps, token, now), now);
  return {
    mentor: view,
    ready: true,
    next,
    slots: slots.map((s) => ({ start: s.start.toISOString(), end: s.end.toISOString() })),
    past,
  };
}

export type BookResult = { ok: true } | { ok: false; error: BookError };

/** Stores the Google event on a row created before the event existed. */
async function attachEvent(db: Database, id: number, eventId: string, meetUrl: string): Promise<void> {
  await db.update(appointments).set({ googleEventId: eventId, meetUrl }).where(eq(appointments.id, id));
}

/**
 * Books the slot starting at `startIso`. The row goes in first: its unique (recruiter, start) index
 * settles races, so only the winner reaches Google. A Google failure removes the row again.
 */
export async function book(deps: BookingDeps, member: MemberRef, startIso: string): Promise<BookResult> {
  const now = deps.now();
  const start = new Date(startIso);
  if (typeof startIso !== "string" || Number.isNaN(start.getTime())) return { ok: false, error: "invalid_start" };

  const mentor = await mentorFor(deps, member);
  const availability = mentor ? await availabilityOf(deps.db, mentor.id) : null;
  const token = mentor ? await deps.accessToken(mentor.id) : null;
  if (!mentor || !availability || !hasHours(availability) || !token) return { ok: false, error: "not_ready" };

  const upcoming = await reconcile(deps, await listUpcomingByMember(deps.db, member.id, now));
  if (upcoming.rows.length > 0) return { ok: false, error: "already_booked" };

  let slot;
  try {
    slot = isSlotOffered(availability, await busyFrom(deps, token, now), now, start);
  } catch (error) {
    console.error("Checking the recruiter's calendar failed", error);
    return { ok: false, error: "calendar_error" };
  }
  if (!slot) return { ok: false, error: "slot_taken" };

  let id: number;
  try {
    id = await insertAppointment(deps.db, {
      memberId: member.id,
      staffUserId: mentor.id,
      startAt: slot.start,
      endAt: slot.end,
      googleEventId: "",
      meetUrl: "",
    });
  } catch (error) {
    if (error instanceof SlotTakenError) return { ok: false, error: "slot_taken" };
    throw error;
  }

  // Two bookings of the same member can both pass the check above; the oldest row wins and the others back out.
  const mine = await listUpcomingByMember(deps.db, member.id, now);
  if (mine.some((row) => row.id < id)) {
    await deleteAppointment(deps.db, id);
    return { ok: false, error: "already_booked" };
  }

  let eventId: string | null = null;
  try {
    const event = await deps.calendar.insertEvent(token, {
      start: slot.start,
      end: slot.end,
      summary: `Sesión de mentoría · ${member.name || member.email}`,
      description: "Sesión de mentoría reservada desde Deploy your Career.",
      attendeeEmail: member.email,
      requestId: deps.newId(),
    });
    eventId = event.id;
    await attachEvent(deps.db, id, event.id, event.meetUrl);
    return { ok: true };
  } catch (error) {
    console.error("Creating the calendar event failed", error);
    if (eventId) await deps.calendar.deleteEvent(token, eventId).catch(() => undefined);
    await deleteAppointment(deps.db, id);
    return { ok: false, error: "calendar_error" };
  }
}

export type CancelResult = { ok: true } | { ok: false; error: CancelError };

async function mayCancel(deps: BookingDeps, actor: CancelActor, row: AppointmentRow): Promise<boolean> {
  if (actor.kind === "member") return row.member.id === actor.userId;
  if (actor.role === "owner") return true;
  if (row.staff.id === actor.userId) return true;
  return isMemberInScope(deps.db, scopeFor({ email: normalizeEmail(actor.email), role: actor.role }, deps.ownerEmails), row.member.id);
}

/**
 * Cancels a session: the Google event first (the attendee gets the cancellation), then the row.
 * Unknown ids and sessions the actor may not touch answer the same `forbidden`. When the recruiter's
 * token is gone the event cannot be removed from here; the row is dropped so the member is not stuck.
 */
export async function cancel(deps: BookingDeps, actor: CancelActor, appointmentId: number): Promise<CancelResult> {
  const row = await findAppointment(deps.db, appointmentId);
  if (!row || !(await mayCancel(deps, actor, row))) return { ok: false, error: "forbidden" };
  try {
    const token = await deps.accessToken(row.staff.id);
    if (token && row.googleEventId) await deps.calendar.deleteEvent(token, row.googleEventId);
  } catch (error) {
    console.error("Deleting the calendar event failed", error);
    return { ok: false, error: "calendar_error" };
  }
  await deleteAppointment(deps.db, row.id);
  return { ok: true };
}

export interface StaffAgenda {
  sessions: StaffSession[];
  /** Recruiters whose calendar connection is gone: their sessions could not be checked against Google. */
  disconnected: string[];
}

/** Upcoming sessions for the Agenda page: an owner sees all of them, an admin the ones they hold. */
export async function listForStaff(deps: BookingDeps, actor: StaffActor): Promise<StaffAgenda> {
  const now = deps.now();
  const rows = actor.role === "owner" ? await listAllUpcoming(deps.db, now) : await listUpcomingByStaff(deps.db, actor.userId, now);
  const checked = await reconcile(deps, rows);
  return { sessions: checked.rows.map(toStaffSession), disconnected: checked.disconnected };
}
