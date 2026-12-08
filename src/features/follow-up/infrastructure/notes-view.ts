import "server-only";
import type { Actor } from "@/features/access/domain/role";
import type { Database } from "@/shared/db/client";
import { canDeleteNote, type NoteView } from "../domain/note";
import { listNotes } from "./notes-repository";

/** A member's notes as this viewer sees them. Callers check first that the member is in their scope. */
export async function notesFor(db: Database, actor: Actor, memberId: string): Promise<NoteView[]> {
  const rows = await listNotes(db, memberId);
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString(), canDelete: canDeleteNote(actor, r.authorEmail) }));
}
