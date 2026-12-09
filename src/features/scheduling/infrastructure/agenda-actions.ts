"use server";

import { requireStaffSession } from "@/features/auth/infrastructure/session";
import { getDb } from "@/shared/db/get-db";
import { liveDeps } from "../application/booking-deps";
import { cancel, confirmRequest, declineRequest, type CancelActor, type StaffActor } from "../application/booking-service";
import type { ConfirmError } from "../application/booking-types";
import { validateAvailability, type Availability, type AvailabilityError } from "../domain/availability";
import { saveSettings } from "./settings-repository";

export type SaveAvailabilityResult = { ok: true; availability: Availability } | { ok: false; error: AvailabilityError | "forbidden" | "failed" };
export type CancelSessionResult = { ok: true } | { ok: false; error: "forbidden" | "calendar_error" | "failed" };
export type AnswerRequestResult = { ok: true } | { ok: false; error: ConfirmError | "failed" };

/**
 * Staff actions of the Agenda page. The caller comes from the session; an availability is always
 * saved for the caller, whatever the input says.
 */
export async function saveAvailability(input: unknown): Promise<SaveAvailabilityResult> {
  const staff = await requireStaffSession();
  if (!staff) return { ok: false, error: "forbidden" };
  const availability = validateAvailability(input);
  if (typeof availability === "string") return { ok: false, error: availability };
  try {
    await saveSettings(getDb(), staff.session.user.id, availability);
    return { ok: true, availability };
  } catch (error) {
    console.error("Saving availability failed", error);
    return { ok: false, error: "failed" };
  }
}

/** Cancels a session the caller may manage: an owner any, an admin theirs or their members'. */
export async function cancelSession(appointmentId: number): Promise<CancelSessionResult> {
  const staff = await requireStaffSession();
  if (!staff || !Number.isSafeInteger(appointmentId)) return { ok: false, error: "forbidden" };
  const actor: CancelActor = { kind: "staff", userId: staff.session.user.id, email: staff.session.user.email, role: staff.role };
  try {
    const result = await cancel(liveDeps(), actor, appointmentId);
    return result.ok ? result : { ok: false, error: result.error };
  } catch (error) {
    console.error("Cancelling a session failed", error);
    return { ok: false, error: "failed" };
  }
}

async function staffActor(): Promise<StaffActor | null> {
  const staff = await requireStaffSession();
  return staff ? { kind: "staff", userId: staff.session.user.id, email: staff.session.user.email, role: staff.role } : null;
}

/** The recruiter received the payment: the request becomes a session (Google event with Meet). */
export async function confirmSessionRequest(requestId: number): Promise<AnswerRequestResult> {
  const actor = await staffActor();
  if (!actor || !Number.isSafeInteger(requestId)) return { ok: false, error: "forbidden" };
  try {
    return await confirmRequest(liveDeps(), actor, requestId);
  } catch (error) {
    console.error("Confirming a session request failed", error);
    return { ok: false, error: "failed" };
  }
}

/** The recruiter rejects a pending request. */
export async function declineSessionRequest(requestId: number): Promise<AnswerRequestResult> {
  const actor = await staffActor();
  if (!actor || !Number.isSafeInteger(requestId)) return { ok: false, error: "forbidden" };
  try {
    return await declineRequest(liveDeps(), actor, requestId);
  } catch (error) {
    console.error("Declining a session request failed", error);
    return { ok: false, error: "failed" };
  }
}
