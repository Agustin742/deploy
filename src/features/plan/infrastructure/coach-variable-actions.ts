"use server";

import { normalizeEmail } from "@/features/access/domain/email";
import { findAllowed } from "@/features/access/infrastructure/allowlist-repository";
import { readOwnerEmails } from "@/features/access/infrastructure/owner-env";
import { requireAllowedSession, requireStaffSession } from "@/features/auth/infrastructure/session";
import type { Database } from "@/shared/db/client";
import { getDb } from "@/shared/db/get-db";
import {
  MAX_COACH_VARIABLES,
  validateExample,
  validateVariableName,
  type CoachArea,
  type CoachVariableError,
  type CoachVariablesResult,
} from "../domain/coach-variables";
import { deleteCoachVariable, insertCoachVariable, listCoachVariables, type CoachKey } from "./coach-variables-repository";

/**
 * The companion's own variables (P12). Server actions are public endpoints: whose list it is comes from
 * the session (an admin edits their own, owners the shared owners' list), never from arguments.
 */
const forbidden: CoachVariablesResult = { ok: false, error: "forbidden" };

async function staffKey(): Promise<CoachKey | undefined> {
  const staff = await requireStaffSession();
  if (!staff) return undefined;
  return staff.role === "admin" ? normalizeEmail(staff.session.user.email) : null;
}

async function respond(run: (db: Database, key: CoachKey) => Promise<CoachVariableError | void>): Promise<CoachVariablesResult> {
  const key = await staffKey();
  if (key === undefined) return forbidden;
  try {
    const db = getDb();
    const error = await run(db, key);
    if (error) return { ok: false, error };
    return { ok: true, variables: await listCoachVariables(db, key) };
  } catch (error) {
    console.error("Coach variable action failed", error);
    return { ok: false, error: "failed" };
  }
}

export async function loadCoachVariables(): Promise<CoachVariablesResult> {
  return respond(async () => undefined);
}

/** Adds a variable with an optional example objective, which the members see while writing one for that area. */
export async function addCoachVariable(name: string, example?: string): Promise<CoachVariablesResult> {
  return respond(async (db, key) => {
    const current = await listCoachVariables(db, key);
    if (current.length >= MAX_COACH_VARIABLES) return "too_many";
    const clean = validateVariableName(name, current.map((v) => v.name));
    if (clean === "invalid" || clean === "duplicate") return clean;
    const cleanExample = validateExample(example);
    if (cleanExample === "invalid") return "invalid";
    await insertCoachVariable(db, key, clean, cleanExample);
  });
}

export async function removeCoachVariable(id: number): Promise<CoachVariablesResult> {
  return respond(async (db, key) => {
    if (typeof id !== "number" || !Number.isSafeInteger(id)) return "invalid";
    await deleteCoachVariable(db, key, id);
  });
}

/**
 * The areas (name and example) the signed-in person sees next to the base variables: their admin's list, or the owners'
 * list when no admin follows them. An admin sees their own list and an owner the owners' list, so both
 * can check what their members get.
 */
export async function loadMyCoachAreas(): Promise<{ ok: true; areas: CoachArea[] } | { ok: false }> {
  const session = await requireAllowedSession();
  if (!session) return { ok: false };
  try {
    const db = getDb();
    const email = normalizeEmail(session.user.email);
    let key: CoachKey = null;
    if (!readOwnerEmails().includes(email)) {
      const entry = await findAllowed(db, email);
      key = entry?.role === "admin" ? email : (entry?.mentorEmail ?? null);
    }
    return { ok: true, areas: (await listCoachVariables(db, key)).map(({ name, example }) => ({ name, example })) };
  } catch (error) {
    console.error("Loading coach variables failed", error);
    return { ok: false };
  }
}
