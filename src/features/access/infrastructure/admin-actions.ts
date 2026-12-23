"use server";

import { requireStaffSession } from "@/features/auth/infrastructure/session";
import { stopCharging } from "@/features/payments/infrastructure/stop-charging";
import type { Database } from "@/shared/db/client";
import { getDb } from "@/shared/db/get-db";
import type { AdminError, AdminResult } from "../domain/allowed-email-view";
import { isValidEmail, normalizeEmail } from "../domain/email";
import { canManage, isListedRole, mentorForNew, type Actor, type ListedRole } from "../domain/role";
import { addAllowed, addClient, closeUnprovenSessions, findAllowed, removeAllowed, setMentor, setRole } from "./allowlist-repository";
import { visibleEntries } from "./visible-entries";

/**
 * Server actions are public endpoints: every one reads the caller's role from the session cookie (never
 * from arguments) and treats its input as untrusted. Owners manage everything; an admin manages only the
 * members assigned to them. Each returns the fresh list the caller may see.
 */
async function currentActor(): Promise<Actor | null> {
  const staff = await requireStaffSession();
  return staff ? { email: normalizeEmail(staff.session.user.email), role: staff.role } : null;
}

/** Runs the change, then answers with the caller's list; `run` may refuse with an error code. */
async function respond(actor: Actor, run: (db: Database) => Promise<AdminError | void>): Promise<AdminResult> {
  try {
    const db = getDb();
    const error = await run(db);
    if (error) return { ok: false, error };
    return { ok: true, emails: await visibleEntries(db, actor) };
  } catch (error) {
    console.error("Allowlist admin action failed", error);
    return { ok: false, error: "failed" };
  }
}

const forbidden: AdminResult = { ok: false, error: "forbidden" };

export async function listAllowedEmails(): Promise<AdminResult> {
  const actor = await currentActor();
  return actor ? respond(actor, async () => {}) : forbidden;
}

export async function addAllowedEmail(email: string, role: ListedRole = "member"): Promise<AdminResult> {
  // Authorization first: a caller without access learns nothing about validation.
  const actor = await currentActor();
  if (!actor) return forbidden;
  if (typeof email !== "string" || !isValidEmail(email)) return { ok: false, error: "invalid_email" };
  if (!isListedRole(role)) return { ok: false, error: "invalid_role" };
  if (role === "admin" && actor.role !== "owner") return forbidden;
  return respond(actor, async (db) => {
    const existing = await findAllowed(db, email);
    if (existing && !canManage(actor, existing)) return "taken";
    await closeUnprovenSessions(db, email);
    if (existing) return;
    const coachEmail = role === "admin" ? null : mentorForNew(actor);
    if (coachEmail) return (await addClient(db, email, coachEmail)) ? undefined : "coach_full";
    await addAllowed(db, email, actor.email, { role });
  });
}

export async function removeAllowedEmail(email: string): Promise<AdminResult> {
  const actor = await currentActor();
  if (!actor) return forbidden;
  if (typeof email !== "string") return { ok: false, error: "invalid_email" };
  return respond(actor, async (db) => {
    const existing = await findAllowed(db, email);
    if (!existing) return;
    if (!canManage(actor, existing)) return "forbidden";
    if (!(await stopCharging(db, email))) return "still_charging";
    await removeAllowed(db, email);
  });
}

/** Owners only: makes a member an admin or an admin a member. A plan never pays for another role, so its subscription is cancelled. */
export async function setEntryRole(email: string, role: ListedRole): Promise<AdminResult> {
  const actor = await currentActor();
  if (!actor || actor.role !== "owner") return forbidden;
  if (typeof email !== "string") return { ok: false, error: "invalid_email" };
  if (!isListedRole(role)) return { ok: false, error: "invalid_role" };
  return respond(actor, async (db) => {
    const existing = await findAllowed(db, email);
    if (!existing || existing.role === role) return;
    if (!(await stopCharging(db, email))) return "still_charging";
    await closeUnprovenSessions(db, email);
    await setRole(db, email, role);
  });
}

/** Owners only: assigns a member to an admin, or back to the owner's pool with null. */
export async function setEntryMentor(email: string, mentorEmail: string | null): Promise<AdminResult> {
  const actor = await currentActor();
  if (!actor || actor.role !== "owner") return forbidden;
  if (typeof email !== "string" || (mentorEmail !== null && typeof mentorEmail !== "string")) {
    return { ok: false, error: "invalid_email" };
  }
  return respond(actor, async (db) => {
    const entry = await findAllowed(db, email);
    if (entry?.role !== "member") return "invalid_mentor";
    if (mentorEmail !== null && (await findAllowed(db, mentorEmail))?.role !== "admin") return "invalid_mentor";
    await closeUnprovenSessions(db, email);
    await setMentor(db, email, mentorEmail);
  });
}
