import type { Actor } from "@/features/access/domain/role";

/** What the staff writes: a plain note, or a record that the recruiter reached out to the member. */
export type StaffNoteKind = "note" | "contact";

/** Every kind in Seguimiento: the staff's, plus `help`, a request the member sent from a reminder answer. */
export type NoteKind = StaffNoteKind | "help";

export const NOTE_MAX_LENGTH = 2000;

export type NoteError = "forbidden" | "empty" | "too_long" | "invalid_kind" | "failed";

/** A note as the staff sees it; `canDelete` is decided on the server for the viewer. */
export interface NoteView {
  id: number;
  kind: NoteKind;
  body: string;
  authorEmail: string;
  /** The author's account name, null when they never signed up or the account is gone. */
  authorName: string | null;
  createdAt: string;
  canDelete: boolean;
}

export type NoteResult = { ok: true; notes: NoteView[] } | { ok: false; error: NoteError };

export const NOTE_ERROR_TEXT: Record<NoteError, string> = {
  forbidden: "No tenés permiso para hacer eso.",
  empty: "Escribí la nota antes de guardarla.",
  too_long: `La nota puede tener hasta ${NOTE_MAX_LENGTH} caracteres.`,
  invalid_kind: "Tipo de nota no válido.",
  failed: "No pudimos guardar el cambio. Probá de nuevo.",
};

const isKind = (value: unknown): value is StaffNoteKind => value === "note" || value === "contact";

/** Trims the text and checks it; a contact may go without text, a plain note may not. */
export function validateNote(body: unknown, kind: unknown): { body: string; kind: StaffNoteKind } | NoteError {
  if (!isKind(kind)) return "invalid_kind";
  if (typeof body !== "string") return "empty";
  const text = body.trim();
  if (text.length > NOTE_MAX_LENGTH) return "too_long";
  if (!text && kind === "note") return "empty";
  return { body: text, kind };
}

/** Owners delete any note; an admin only the notes they wrote. */
export function canDeleteNote(actor: Actor, authorEmail: string): boolean {
  return actor.role === "owner" || actor.email === authorEmail;
}
