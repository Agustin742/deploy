"use server";

import { normalizeEmail } from "@/features/access/domain/email";
import { getAccess } from "@/features/auth/infrastructure/session";
import { agendaReturnUrl } from "@/features/payments/domain/paths";
import { confirmPurchase } from "@/features/payments/infrastructure/confirm-purchase";
import { openCheckout } from "@/features/payments/infrastructure/open-checkout";
import { liveDeps } from "../application/booking-deps";
import { bookingState, cancel, cancelRequest, requestSession, settlePaidRequest, type MemberRef } from "../application/booking-service";
import type { BookError, MyBooking } from "../application/booking-types";
import { livePaymentDeps } from "./live-payments";

export type BookingActionError = BookError | "payment_failed" | "forbidden" | "failed";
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

/**
 * The member's Agenda: mentor, next session and free slots. A request already paid is confirmed on the way.
 * `paymentId` comes when the member returns from paying: it is read from Mercado Pago, in case its notice was lost.
 */
export async function getMyBooking(paymentId?: string): Promise<BookingResult> {
  return respond(async (member, deps) => {
    if (paymentId) await receive(paymentId);
    await settle(member, deps);
    return null;
  });
}

async function receive(paymentId: string): Promise<void> {
  try {
    const payments = livePaymentDeps();
    if (payments) await confirmPurchase(payments, { paymentId, purchase: null });
  } catch (error) {
    console.error("Reading a payment just made failed", error);
  }
}

/** The Agenda still answers when it fails: the request stays pending and the payment unused. */
async function settle(member: MemberRef, deps: ReturnType<typeof liveDeps>): Promise<void> {
  try {
    await settlePaidRequest(deps, member);
  } catch (error) {
    console.error("Confirming a paid session failed", error);
  }
}

export type PayResult = { ok: true; url: string } | { ok: false; error: BookingActionError };

/** Opens Mercado Pago for the time the member asked for. The payment confirms it by itself. */
export async function payMySession(): Promise<PayResult> {
  const member = await currentMember();
  if (!member) return { ok: false, error: "forbidden" };
  try {
    const booking = await bookingState(liveDeps(), member);
    // Already paid or nothing to pay here: a second payment would be for nothing.
    if (booking.sessionPrice === null || booking.paidSessions > 0 || booking.request?.status !== "pending") return { ok: false, error: "payment_failed" };
    const result = await openCheckout({ planId: "session", email: member.email, payerEmail: member.email }, agendaReturnUrl);
    return result.ok ? result : { ok: false, error: "payment_failed" };
  } catch (error) {
    console.error("Opening the payment of a session failed", error);
    return { ok: false, error: "payment_failed" };
  }
}

/** Asks the member's mentor for the slot starting at `startIso` (an ISO date-time); confirmed when the payment is received, or now when they have a session paid. */
export async function bookSession(startIso: string): Promise<BookingResult> {
  if (typeof startIso !== "string" || startIso.length > 40) {
    return (await currentMember()) ? { ok: false, error: "invalid_start" } : forbidden;
  }
  return respond(async (member, deps) => {
    const result = await requestSession(deps, member, startIso);
    if (!result.ok) return result.error;
    await settle(member, deps);
    return null;
  });
}

/** Withdraws the member's own pending request. One already answered just reloads the Agenda. */
export async function cancelMyRequest(requestId: number): Promise<BookingResult> {
  if (!Number.isSafeInteger(requestId)) return forbidden;
  return respond(async (member, deps) => {
    const result = await cancelRequest(deps, member.id, requestId);
    return result.ok || result.error === "gone" ? null : "forbidden";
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
