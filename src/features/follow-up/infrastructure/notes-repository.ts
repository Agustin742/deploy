import { and, desc, eq, inArray, max } from "drizzle-orm";
import type { Database } from "@/shared/db/client";
import { user } from "@/shared/db/schema/auth-schema";
import type { NoteKind } from "../domain/note";
import { memberNotes } from "./schema";

export interface NoteRow {
  id: number;
  kind: NoteKind;
  body: string;
  authorEmail: string;
  authorName: string | null;
  createdAt: Date;
}

/** A member's notes, newest first, with the author's account name when there is one. */
export async function listNotes(db: Database, memberId: string): Promise<NoteRow[]> {
  const rows = await db
    .select({
      id: memberNotes.id,
      kind: memberNotes.kind,
      body: memberNotes.body,
      authorEmail: memberNotes.authorEmail,
      authorName: user.name,
      createdAt: memberNotes.createdAt,
    })
    .from(memberNotes)
    .leftJoin(user, eq(user.email, memberNotes.authorEmail))
    .where(eq(memberNotes.memberId, memberId))
    .orderBy(desc(memberNotes.createdAt), desc(memberNotes.id));
  return rows.map((r) => ({ ...r, kind: r.kind === "contact" || r.kind === "help" ? r.kind : "note" }));
}

export async function insertNote(db: Database, note: { memberId: string; authorEmail: string; kind: NoteKind; body: string }) {
  await db.insert(memberNotes).values(note);
}

export async function findNote(db: Database, id: number): Promise<{ memberId: string; authorEmail: string } | null> {
  const [row] = await db
    .select({ memberId: memberNotes.memberId, authorEmail: memberNotes.authorEmail })
    .from(memberNotes)
    .where(eq(memberNotes.id, id))
    .limit(1);
  return row ?? null;
}

export async function deleteNote(db: Database, id: number) {
  await db.delete(memberNotes).where(eq(memberNotes.id, id));
}

/** The latest note of `kind` for each of these members; members without one are absent. */
async function latestByMember(db: Database, memberIds: string[], kind: NoteKind): Promise<Map<string, Date>> {
  if (!memberIds.length) return new Map();
  const rows = await db
    .select({ memberId: memberNotes.memberId, at: max(memberNotes.createdAt) })
    .from(memberNotes)
    .where(and(inArray(memberNotes.memberId, memberIds), eq(memberNotes.kind, kind)))
    .groupBy(memberNotes.memberId);
  return new Map(rows.filter((r) => r.at).map((r) => [r.memberId, new Date(r.at as Date | string)]));
}

/** When each of these members was last contacted; members never contacted are absent. */
export const lastContactByMember = (db: Database, memberIds: string[]) => latestByMember(db, memberIds, "contact");

/** When each of these members last asked for help; members who never did are absent. */
export const lastHelpByMember = (db: Database, memberIds: string[]) => latestByMember(db, memberIds, "help");
