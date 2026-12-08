"use server";

import { normalizeEmail } from "@/features/access/domain/email";
import { getAccess } from "@/features/auth/infrastructure/session";
import { liveDeps } from "../application/booking-deps";
import { book, bookingState, cancel, type MemberRef } from "../application/booking-service";
import type { BookError, MyBooking } from "../application/booking-types";

export type BookingActionError = BookError | "forbidden" | "failed";
export type BookingResult = { ok: true; booking: MyBooking } | { ok: false; error: BookingActionError };

/**
 * Server actions are public endpoints: the member comes from the session, never from arguments, and
 * every argument is validated. Only members book (staff are never someone's mentee).
 */
async function currentMember(): Promise<MemberRef | null> {
  const access = await getAccess();
  if (access.state !== "allowed" || access.role !== "member") return null;
  const { id, email, name } = access.session.user;
  return { id, email: normalizeEmail(email), name: name ?? "" };
}

const forbidden: BookingResult = { ok: false, error: "forbidden" };

async function respond(run: (member: MemberRef, deps: ReturnType<typeof liveDeps>) => Promise<BookingActionError | null>): Promise<BookingResult> {
  const member = await currentMember();
  if (!member) return forbidden;
  try {
    const deps = liveDeps();
    const error = await run(member, deps);
    if (error) return { ok: false, error };
    return { ok: true, booking: await bookingState(deps, member) };
  } catch (error) {
    console.error("Booking action failed", error);
    return { ok: false, error: "failed" };
  }
}

/** The member's Agenda: mentor, next session and free slots. */
export async function getMyBooking(): Promise<BookingResult> {
  return respond(async () => null);
}

/** Books the slot starting at `startIso` (an ISO date-time) with the member's mentor. */
export async function bookSession(startIso: string): Promise<BookingResult> {
  if (typeof startIso !== "string" || startIso.length > 40) {
    return (await currentMember()) ? { ok: false, error: "invalid_start" } : forbidden;
  }
  return respond(async (member, deps) => {
    const result = await book(deps, member, startIso);
    return result.ok ? null : result.error;
  });
}

/** Cancels the member's own session. */
export async function cancelMySession(appointmentId: number): Promise<BookingResult> {
  if (!Number.isSafeInteger(appointmentId)) return forbidden;
  return respond(async (member, deps) => {
    const result = await cancel(deps, { kind: "member", userId: member.id }, appointmentId);
    return result.ok ? null : result.error === "forbidden" ? "forbidden" : "failed";
  });
}
