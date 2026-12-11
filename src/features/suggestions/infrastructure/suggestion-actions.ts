"use server";

import { requireAllowedSession } from "@/features/auth/infrastructure/session";
import { getDb } from "@/shared/db/get-db";
import { MAX_SUGGESTIONS_PER_DAY, validateSuggestion } from "../domain/suggestion";
import { countSince, insertSuggestion, listMine, type MySuggestion } from "./suggestions-repository";

export type SuggestionError = "unauthorized" | "invalid" | "too_many" | "failed";
export type SuggestionsResult = { ok: true; mine: MySuggestion[] } | { ok: false; error: SuggestionError };

const DAY_MS = 86_400_000;

/** The signed-in member's own suggestions. The member comes from the session, never from arguments. */
export async function loadMySuggestions(): Promise<SuggestionsResult> {
  const session = await requireAllowedSession();
  if (!session) return { ok: false, error: "unauthorized" };
  try {
    return { ok: true, mine: await listMine(getDb(), session.user.id) };
  } catch (error) {
    console.error("Loading suggestions failed", error);
    return { ok: false, error: "failed" };
  }
}

/** Saves a suggestion from the signed-in member and answers with their updated list. */
export async function sendSuggestion(text: string): Promise<SuggestionsResult> {
  const session = await requireAllowedSession();
  if (!session) return { ok: false, error: "unauthorized" };
  const body = validateSuggestion(text);
  if (body === "invalid") return { ok: false, error: "invalid" };
  const db = getDb();
  try {
    if ((await countSince(db, session.user.id, new Date(Date.now() - DAY_MS))) >= MAX_SUGGESTIONS_PER_DAY) {
      return { ok: false, error: "too_many" };
    }
    await insertSuggestion(db, { userId: session.user.id, body });
    return { ok: true, mine: await listMine(db, session.user.id) };
  } catch (error) {
    console.error("Saving a suggestion failed", error);
    return { ok: false, error: "failed" };
  }
}
