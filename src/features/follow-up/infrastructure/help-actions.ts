"use server";

import { normalizeEmail } from "@/features/access/domain/email";
import { requireAllowedSession } from "@/features/auth/infrastructure/session";
import { getDb } from "@/shared/db/get-db";
import { validateHelpRequest } from "../domain/help";
import { insertNote } from "./notes-repository";

export type HelpResult = { ok: true } | { ok: false; error: "unauthorized" | "invalid" | "failed" };

/**
 * Tells the signed-in member's recruiter that they asked for help, as a `help` row in the member's Seguimiento.
 * Server actions are public endpoints: the member comes from the session, never from arguments, so a member can
 * only ever write about themselves. The text is written here from the topic, never taken whole from the caller.
 */
export async function requestHelp(topic: string, empresa: string, puesto: string, note: string): Promise<HelpResult> {
  const session = await requireAllowedSession();
  if (!session) return { ok: false, error: "unauthorized" };
  const body = validateHelpRequest(topic, empresa, puesto, note);
  if (body === "invalid") return { ok: false, error: "invalid" };
  try {
    await insertNote(getDb(), { memberId: session.user.id, authorEmail: normalizeEmail(session.user.email), kind: "help", body });
    return { ok: true };
  } catch (error) {
    console.error("Recording a help request failed", error);
    return { ok: false, error: "failed" };
  }
}
