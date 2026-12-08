"use server";

import { requireStaffSession } from "@/features/auth/infrastructure/session";
import { getDb } from "@/shared/db/get-db";
import { liveDeps } from "../application/booking-deps";
import { cancel, type CancelActor } from "../application/booking-service";
import { validateAvailability, type Availability, type AvailabilityError } from "../domain/availability";
import { saveSettings } from "./settings-repository";

export type SaveAvailabilityResult = { ok: true; availability: Availability } | { ok: false; error: AvailabilityError | "forbidden" | "failed" };
export type CancelSessionResult = { ok: true } | { ok: false; error: "forbidden" | "calendar_error" | "failed" };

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
