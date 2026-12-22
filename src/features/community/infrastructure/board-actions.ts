"use server";

import { isStaff } from "@/features/access/domain/role";
import { readOwnerEmails } from "@/features/access/infrastructure/owner-env";
import { getAccess } from "@/features/auth/infrastructure/session";
import { todayIn } from "@/features/reminders/domain/digest";
import { DEFAULT_TIMEZONE } from "@/features/scheduling/domain/availability";
import type { Database } from "@/shared/db/client";
import { getDb } from "@/shared/db/get-db";
import { ANSWER_MAX, checkNote, line, type BoardView, type PastNote } from "../domain/board";
import {
  currentOffer, deleteAnswer, deleteNote, deletePosterAnswer, dismissOffer, endHelp, insertAnswer, insertNote, listPastNotes, markSeen, readBoard,
  type BoardRefusal, type BoardViewer,
} from "./board-repository";

export type BoardError = "unauthorized" | "invalid" | "failed" | BoardRefusal;
export type BoardResult = { ok: true; board: BoardView } | { ok: false; error: BoardError };
export type PastNotesResult = { ok: true; notes: PastNote[] } | { ok: false; error: BoardError };

const isId = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v > 0;

/** The signed-in person with their role, both from the session: no argument ever says who is acting. */
async function findViewer(): Promise<BoardViewer | null> {
  const access = await getAccess();
  return access.state === "allowed" ? { userId: access.session.user.id, owners: readOwnerEmails(), staff: isStaff(access.role) } : null;
}

/** Runs a change and answers with the fresh board, as many pages of it as the person had open. */
async function onBoard(pages: number, run?: (db: Database, viewer: BoardViewer, now: Date) => Promise<BoardError | null | void>): Promise<BoardResult> {
  const viewer = await findViewer();
  if (!viewer) return { ok: false, error: "unauthorized" };
  try {
    const db = getDb();
    const error = await run?.(db, viewer, new Date());
    if (error) return { ok: false, error };
    const now = new Date();
    return { ok: true, board: await readBoard(db, viewer, { pages: isId(pages) ? pages : 1, now, today: todayIn(DEFAULT_TIMEZONE, now) }) };
  } catch (error) {
    console.error("Board action failed", error);
    return { ok: false, error: "failed" };
  }
}

export async function loadBoard(pages: number): Promise<BoardResult> {
  return onBoard(pages);
}

/** Pins a note. `input` is checked here whatever the form did. */
export async function pinNote(input: unknown, pages: number): Promise<BoardResult> {
  return onBoard(pages, async (db, viewer, now) => {
    const fields = checkNote(input, now);
    if (!fields) return "invalid";
    if (fields.kind === "cartel" && !viewer.staff) return "unauthorized";
    return insertNote(db, viewer, fields, now);
  });
}

/** Cheers, joins, offers a hand or answers a poster: the note's kind says which. */
export async function answerNote(noteId: number, text: string, pages: number): Promise<BoardResult> {
  return onBoard(pages, async (db, viewer, now) => (isId(noteId) ? insertAnswer(db, viewer, noteId, line(text, ANSWER_MAX), now) : "gone"));
}

export async function withdrawAnswer(noteId: number, pages: number): Promise<BoardResult> {
  return onBoard(pages, async (db, viewer) => (isId(noteId) ? deleteAnswer(db, viewer.userId, noteId) : "gone"));
}

/** The team takes an answer off a poster. */
export async function removeAnswer(noteId: number, profileId: number, pages: number): Promise<BoardResult> {
  return onBoard(pages, async (db, viewer) => {
    if (!viewer.staff) return "unauthorized";
    return isId(noteId) && isId(profileId) ? deletePosterAnswer(db, noteId, profileId) : "gone";
  });
}

export async function removeNote(noteId: number, pages: number): Promise<BoardResult> {
  return onBoard(pages, async (db, viewer) => (isId(noteId) && (await deleteNote(db, viewer, noteId)) ? null : "gone"));
}

/** "Ya lo resolví": the person's own help note comes off. */
export async function solveNote(noteId: number, pages: number): Promise<BoardResult> {
  return onBoard(pages, async (db, viewer, now) => (isId(noteId) && (await endHelp(db, viewer.userId, noteId, now)) ? null : "gone"));
}

export async function markNewsSeen(until: string, pages: number): Promise<BoardResult> {
  return onBoard(pages, async (db, viewer, now) => {
    const time = new Date(typeof until === "string" ? until : "");
    if (Number.isNaN(time.getTime())) return "invalid";
    await markSeen(db, viewer.userId, time, now);
  });
}

/** Pins the achievement the app offered. The text is the server's own. */
export async function pinOffer(key: string, pages: number): Promise<BoardResult> {
  return onBoard(pages, async (db, viewer, now) => {
    const offer = await currentOffer(db, viewer.userId, key, todayIn(DEFAULT_TIMEZONE, now));
    if (!offer) return "gone";
    return insertNote(db, viewer, { kind: "logro", text: offer.text, hint: "", join: false, contact: "", happensAt: null }, now, offer.key);
  });
}

export async function skipOffer(key: string, pages: number): Promise<BoardResult> {
  return onBoard(pages, async (db, viewer, now) => {
    const offer = await currentOffer(db, viewer.userId, key, todayIn(DEFAULT_TIMEZONE, now));
    if (!offer) return "gone";
    await dismissOffer(db, viewer.userId, offer.key);
  });
}

/** What someone pinned before, for their profile. */
export async function loadPastNotes(profileId: number): Promise<PastNotesResult> {
  const viewer = await findViewer();
  if (!viewer) return { ok: false, error: "unauthorized" };
  try {
    return { ok: true, notes: isId(profileId) ? await listPastNotes(getDb(), viewer, profileId, new Date()) : [] };
  } catch (error) {
    console.error("Loading past notes failed", error);
    return { ok: false, error: "failed" };
  }
}
