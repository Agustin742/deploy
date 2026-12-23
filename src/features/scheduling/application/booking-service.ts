import "server-only";
import { eq } from "drizzle-orm";
import { normalizeEmail } from "@/features/access/domain/email";
import type { StaffRole } from "@/features/access/domain/role";
import { allowedEmails } from "@/features/access/infrastructure/schema";
import { isMemberInScope, scopeFor } from "@/features/admin-metrics/infrastructure/metrics-repository";
import { countSessionCredits, nextSessionPayment } from "@/features/payments/infrastructure/session-credits";
import type { Database } from "@/shared/db/client";
import { user } from "@/shared/db/schema/auth-schema";
import { hasHours, validateAvailability, type Availability } from "../domain/availability";
import { BOOKING_WINDOW_DAYS, freeSlots, isSlotOffered } from "../domain/slots";
import {
  deleteAppointment,
  findAppointment,
  findHolder,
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
import {
  closeOverlappingRequests,
  deleteClosedRequests,
  deleteRequest,
  findRequest,
  insertRequest,
  listPendingRequests,
  listRequestsByMember,
  setRequestStatus,
  type RequestRow,
} from "../infrastructure/requests-repository";
import type * as GoogleCalendar from "../infrastructure/google-calendar";
import { readSettings } from "../infrastructure/settings-repository";
import { appointments } from "../infrastructure/schema";
import type { BookError, CancelError, ConfirmError, MemberRequest, MemberSession, MyBooking, Person, StaffRequest, StaffSession } from "./booking-types";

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
  /** Pesos of a session paid to the founders through Mercado Pago, or null while payments are not set up. */
  sessionPrice: number | null;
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
 * (in OWNER_EMAILS order) who connected a calendar. Null when nobody can take the session, also when
 * the admin's own access ended: their clients keep the app for some days, without sessions.
 */
export async function mentorFor(deps: BookingDeps, member: MemberRef): Promise<Person | null> {
  const [row] = await deps.db
    .select({ mentorEmail: allowedEmails.mentorEmail })
    .from(allowedEmails)
    .where(eq(allowedEmails.email, normalizeEmail(member.email)))
    .limit(1);
  if (row?.mentorEmail) {
    const email = normalizeEmail(row.mentorEmail);
    const [entry] = await deps.db.select({ accessUntil: allowedEmails.accessUntil }).from(allowedEmails).where(eq(allowedEmails.email, email));
    return entry?.accessUntil && entry.accessUntil <= deps.now() ? null : userByEmail(deps.db, email);
  }
  for (const email of deps.ownerEmails) {
    const owner = await userByEmail(deps.db, email);
    if (owner && (await findConnectionStatus(deps.db, owner.id))) return owner;
  }
  return null;
}

/** Only sessions with the founders are paid here: the money of another coach's sessions is not ours. */
const isPaidHere = (deps: BookingDeps, staff: Person): boolean => deps.ownerEmails.includes(normalizeEmail(staff.email));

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

const toMemberRequest = (row: RequestRow): MemberRequest => ({
  id: row.id,
  startAt: row.startAt.toISOString(),
  endAt: row.endAt.toISOString(),
  status: row.status,
  mentorName: row.staff.name || row.staff.email,
});

const toStaffRequest = (row: RequestRow): StaffRequest => ({
  id: row.id,
  startAt: row.startAt.toISOString(),
  endAt: row.endAt.toISOString(),
  member: personOf(row.member),
  recruiter: personOf(row.staff),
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

/** The member's pending request still ahead, if any. */
const pendingOf = (rows: RequestRow[]) => rows.find((r) => r.status === "pending") ?? null;

/**
 * The member's Agenda tab: their mentor, whether booking is open, their next session, their latest
 * request (pending, or the answer to it), the free slots and how the session is paid.
 */
export async function bookingState(deps: BookingDeps, member: MemberRef): Promise<MyBooking> {
  const mentor = await mentorFor(deps, member);
  const paidHere = mentor !== null && isPaidHere(deps, mentor);
  const [state, paidSessions] = await Promise.all([agendaState(deps, member, mentor), paidHere ? countSessionCredits(deps.db, member.email) : 0]);
  return { ...state, sessionPrice: paidHere ? deps.sessionPrice : null, paidSessions };
}

async function agendaState(deps: BookingDeps, member: MemberRef, mentor: Person | null): Promise<Omit<MyBooking, "sessionPrice" | "paidSessions">> {
  const now = deps.now();
  const [upcoming, pastRows, requests] = await Promise.all([
    listUpcomingByMember(deps.db, member.id, now).then((rows) => reconcile(deps, rows)),
    listPastByMember(deps.db, member.id, now),
    listRequestsByMember(deps.db, member.id, now),
  ]);
  const next = upcoming.rows[0] ? toMemberSession(upcoming.rows[0]) : null;
  const latest = next ? null : (pendingOf(requests) ?? requests[0] ?? null);
  const request = latest ? toMemberRequest(latest) : null;
  const past = pastRows.map((r) => ({ id: r.id, startAt: r.startAt.toISOString(), mentorName: r.staffName || r.staffEmail }));
  if (!mentor) return { mentor: null, ready: false, next, request, slots: [], past };

  const availability = await availabilityOf(deps.db, mentor.id);
  const connected = Boolean(await findConnectionStatus(deps.db, mentor.id));
  const ready = connected && availability !== null && hasHours(availability);
  const view = { name: mentor.name || mentor.email };
  if (!ready || !availability || next || request?.status === "pending") return { mentor: view, ready, next, request, slots: [], past };

  const token = await deps.accessToken(mentor.id);
  if (!token) return { mentor: view, ready: false, next, request, slots: [], past };
  const slots = freeSlots(availability, await busyFrom(deps, token, now), now);
  return {
    mentor: view,
    ready: true,
    next,
    request,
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
 * Asks for the slot starting at `startIso`. The request blocks nothing: the time stays offered to
 * everyone until the recruiter confirms a request for it. One upcoming session or pending request per member.
 */
export async function requestSession(deps: BookingDeps, member: MemberRef, startIso: string): Promise<BookResult> {
  const now = deps.now();
  const start = new Date(startIso);
  if (typeof startIso !== "string" || Number.isNaN(start.getTime())) return { ok: false, error: "invalid_start" };

  const mentor = await mentorFor(deps, member);
  const availability = mentor ? await availabilityOf(deps.db, mentor.id) : null;
  const token = mentor ? await deps.accessToken(mentor.id) : null;
  if (!mentor || !availability || !hasHours(availability) || !token) return { ok: false, error: "not_ready" };

  const upcoming = await reconcile(deps, await listUpcomingByMember(deps.db, member.id, now));
  if (upcoming.rows.length > 0) return { ok: false, error: "already_booked" };
  if (pendingOf(await listRequestsByMember(deps.db, member.id, now))) return { ok: false, error: "already_requested" };

  let slot;
  try {
    slot = isSlotOffered(availability, await busyFrom(deps, token, now), now, start);
  } catch (error) {
    console.error("Checking the recruiter's calendar failed", error);
    return { ok: false, error: "calendar_error" };
  }
  if (!slot) return { ok: false, error: "slot_taken" };

  const id = await insertRequest(deps.db, { memberId: member.id, staffUserId: mentor.id, startAt: slot.start, endAt: slot.end });
  // Two requests of the same member can both pass the check above; the oldest one stays.
  const pending = (await listRequestsByMember(deps.db, member.id, now)).filter((r) => r.status === "pending");
  if (pending.some((r) => r.id < id)) {
    await deleteRequest(deps.db, id);
    return { ok: false, error: "already_requested" };
  }
  await deleteClosedRequests(deps.db, member.id);
  return { ok: true };
}

type ReserveResult = { ok: true } | { ok: false; error: "already_booked" | "slot_taken" | "calendar_error" };

/**
 * Books a slot with the recruiter: the row goes in first, so its unique (recruiter, start) index
 * settles races and only the winner reaches Google. A Google failure removes the row again.
 */
async function reserve(deps: BookingDeps, member: Person, staffUserId: string, token: string, slot: { start: Date; end: Date }, paymentId: string | null): Promise<ReserveResult> {
  const now = deps.now();
  let id: number;
  try {
    id = await insertAppointment(deps.db, {
      memberId: member.id,
      staffUserId,
      startAt: slot.start,
      endAt: slot.end,
      googleEventId: "",
      meetUrl: "",
      paymentId,
    });
  } catch (error) {
    if (error instanceof SlotTakenError) return { ok: false, error: "slot_taken" };
    throw error;
  }

  // Two bookings of the same member can both pass the checks before; the oldest row wins and the others back out.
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

export type ConfirmResult = { ok: true } | { ok: false; error: ConfirmError };
export type AnswerResult = { ok: true } | { ok: false; error: "forbidden" | "gone" };

/** Whether staff may answer a request: same rule as cancelling a session. */
async function mayAnswer(deps: BookingDeps, actor: StaffActor, row: RequestRow): Promise<boolean> {
  return mayCancel(deps, actor, row);
}

const overlaps = (a: { start: Date; end: Date }, b: { start: Date; end: Date }) => a.start < b.end && a.end > b.start;

/**
 * The recruiter received the payment: the request becomes a session, booked exactly as before (row,
 * Google event with the member as attendee, Meet). The time is checked against Google again first;
 * when it is taken the request is closed as unavailable. Other pending requests for that time close too.
 */
export async function confirmRequest(deps: BookingDeps, actor: StaffActor, requestId: number): Promise<ConfirmResult> {
  const row = await findRequest(deps.db, requestId);
  if (!row || !(await mayAnswer(deps, actor, row))) return { ok: false, error: "forbidden" };
  return bookRequest(deps, row);
}

/**
 * Confirms by itself the time the member asked for, when they have a session paid. Runs when the payment
 * arrives and when the member opens the Agenda, so a lost notice or a Google failure only delays it. A
 * payment is never lost: when the time was taken, it stays for the next one they choose.
 */
export async function settlePaidRequest(deps: BookingDeps, member: Pick<MemberRef, "id" | "email">): Promise<boolean> {
  const row = pendingOf(await listRequestsByMember(deps.db, member.id, deps.now()));
  if (!row || !isPaidHere(deps, row.staff) || !(await nextSessionPayment(deps.db, member.email))) return false;
  return (await bookRequest(deps, row)).ok;
}

/** The same, for a payment notice: it only knows the email, and the buyer may not have an account yet. */
export async function settlePaidEmail(deps: BookingDeps, email: string): Promise<boolean> {
  const member = await userByEmail(deps.db, normalizeEmail(email));
  return member ? settlePaidRequest(deps, member) : false;
}

/** Turns a pending request into a session, using a payment of the member when they have one. */
async function bookRequest(deps: BookingDeps, row: RequestRow): Promise<ConfirmResult> {
  const now = deps.now();
  if (row.status !== "pending" || row.startAt <= now) return { ok: false, error: "gone" };

  const token = await deps.accessToken(row.staff.id);
  if (!token) return { ok: false, error: "calendar_error" };
  const upcoming = await reconcile(deps, await listUpcomingByMember(deps.db, row.member.id, now));
  if (upcoming.rows.length > 0) return { ok: false, error: "already_booked" };

  const slot = { start: row.startAt, end: row.endAt };
  let busy;
  try {
    busy = await busyFrom(deps, token, now);
  } catch (error) {
    console.error("Checking the recruiter's calendar failed", error);
    return { ok: false, error: "calendar_error" };
  }
  if (busy.some((block) => overlaps(block, slot))) {
    await setRequestStatus(deps.db, row.id, "unavailable");
    return { ok: false, error: "slot_taken" };
  }

  const paymentId = isPaidHere(deps, row.staff) ? await nextSessionPayment(deps.db, row.member.email) : null;
  const result = await reserve(deps, row.member, row.staff.id, token, slot, paymentId);
  if (!result.ok) {
    if (result.error !== "slot_taken") return result;
    // The payment notice and the Agenda can confirm the same request at once: losing against oneself is not losing the time.
    const holder = await findHolder(deps.db, row.staff.id, slot.start);
    if (holder === null || holder === row.member.id) return { ok: false, error: "already_booked" };
    await setRequestStatus(deps.db, row.id, "unavailable");
    return result;
  }
  await deleteRequest(deps.db, row.id);
  await closeOverlappingRequests(deps.db, row.staff.id, slot.start, slot.end);
  return { ok: true };
}

/** The recruiter rejects a pending request; the member sees it and can ask for another time. */
export async function declineRequest(deps: BookingDeps, actor: StaffActor, requestId: number): Promise<AnswerResult> {
  const row = await findRequest(deps.db, requestId);
  if (!row || !(await mayAnswer(deps, actor, row))) return { ok: false, error: "forbidden" };
  if (row.status !== "pending") return { ok: false, error: "gone" };
  await setRequestStatus(deps.db, row.id, "declined");
  return { ok: true };
}

/** The member withdraws their own pending request. */
export async function cancelRequest(deps: BookingDeps, memberId: string, requestId: number): Promise<AnswerResult> {
  const row = await findRequest(deps.db, requestId);
  if (!row || row.member.id !== memberId) return { ok: false, error: "forbidden" };
  if (row.status !== "pending") return { ok: false, error: "gone" };
  await deleteRequest(deps.db, row.id);
  return { ok: true };
}

export type CancelResult = { ok: true } | { ok: false; error: CancelError };

async function mayCancel(deps: BookingDeps, actor: CancelActor, row: Pick<AppointmentRow, "member" | "staff">): Promise<boolean> {
  if (actor.kind === "member") return row.member.id === actor.userId;
  if (actor.role === "owner") return true;
  if (row.staff.id === actor.userId) return true;
  return isMemberInScope(deps.db, scopeFor({ email: normalizeEmail(actor.email), role: actor.role }, deps.ownerEmails), row.member.id);
}

/**
 * Cancels a session: the Google event first (the attendee gets the cancellation), then the row.
 * Unknown ids and sessions the actor may not touch answer the same `forbidden`. When the recruiter's
 * token is gone the event cannot be removed from here; the row is dropped so the member is not stuck.
 * Dropping it gives a paid session back, so the member cannot do it once the session started.
 */
export async function cancel(deps: BookingDeps, actor: CancelActor, appointmentId: number): Promise<CancelResult> {
  const row = await findAppointment(deps.db, appointmentId);
  if (!row || !(await mayCancel(deps, actor, row))) return { ok: false, error: "forbidden" };
  if (actor.kind === "member" && row.paymentId && row.startAt <= deps.now()) return { ok: false, error: "forbidden" };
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
  /** Pending requests, soonest first. */
  requests: StaffRequest[];
  /** Recruiters whose calendar connection is gone: their sessions could not be checked against Google. */
  disconnected: string[];
}

/** Upcoming sessions and pending requests for the Agenda page: an owner sees all of them, an admin the ones they hold. */
export async function listForStaff(deps: BookingDeps, actor: StaffActor): Promise<StaffAgenda> {
  const now = deps.now();
  const owner = actor.role === "owner";
  const [rows, requests] = await Promise.all([
    owner ? listAllUpcoming(deps.db, now) : listUpcomingByStaff(deps.db, actor.userId, now),
    listPendingRequests(deps.db, now, owner ? undefined : actor.userId),
  ]);
  const checked = await reconcile(deps, rows);
  return { sessions: checked.rows.map(toStaffSession), requests: requests.map(toStaffRequest), disconnected: checked.disconnected };
}
