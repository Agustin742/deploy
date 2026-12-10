"use server";

import { normalizeEmail } from "@/features/access/domain/email";
import type { Actor } from "@/features/access/domain/role";
import { readOwnerEmails } from "@/features/access/infrastructure/owner-env";
import { isMemberInScope, scopeFor } from "@/features/admin-metrics/infrastructure/metrics-repository";
import { requireStaffSession } from "@/features/auth/infrastructure/session";
import type { Database } from "@/shared/db/client";
import { getDb } from "@/shared/db/get-db";
import { canDeleteNote, validateNote, type NoteError, type NoteResult, type StaffNoteKind } from "../domain/note";
import { deleteNote, findNote, insertNote } from "./notes-repository";
import { notesFor } from "./notes-view";

/**
 * Server actions are public endpoints: the caller's role comes from the session cookie, never from
 * arguments, and every change first checks that the member is one the caller follows. Each answers
 * with the member's fresh notes as the caller sees them.
 */
async function currentActor(): Promise<Actor | null> {
  const staff = await requireStaffSession();
  return staff ? { email: normalizeEmail(staff.session.user.email), role: staff.role } : null;
}

const forbidden: NoteResult = { ok: false, error: "forbidden" };

async function respond(actor: Actor, memberId: string, run: (db: Database) => Promise<NoteError | void>): Promise<NoteResult> {
  try {
    const db = getDb();
    if (!(await isMemberInScope(db, scopeFor(actor, readOwnerEmails()), memberId))) return forbidden;
    const error = await run(db);
    if (error) return { ok: false, error };
    return { ok: true, notes: await notesFor(db, actor, memberId) };
  } catch (error) {
    console.error("Member note action failed", error);
    return { ok: false, error: "failed" };
  }
}

export async function addMemberNote(memberId: string, body: string, kind: StaffNoteKind): Promise<NoteResult> {
  // Authorization first: a caller without access learns nothing about validation.
  const actor = await currentActor();
  if (!actor || typeof memberId !== "string") return forbidden;
  return respond(actor, memberId, async (db) => {
    const note = validateNote(body, kind);
    if (typeof note === "string") return note;
    await insertNote(db, { memberId, authorEmail: actor.email, ...note });
  });
}

export async function deleteMemberNote(noteId: number): Promise<NoteResult> {
  const actor = await currentActor();
  if (!actor || !Number.isSafeInteger(noteId)) return forbidden;
  let note: Awaited<ReturnType<typeof findNote>>;
  try {
    note = await findNote(getDb(), noteId);
  } catch (error) {
    console.error("Member note lookup failed", error);
    return { ok: false, error: "failed" };
  }
  // An unknown note answers like a forbidden one, so ids reveal nothing.
  if (!note) return forbidden;
  const { memberId, authorEmail } = note;
  return respond(actor, memberId, async (db) => {
    if (!canDeleteNote(actor, authorEmail)) return "forbidden";
    await deleteNote(db, noteId);
  });
}
