import { and, count, desc, eq, gt, inArray, isNull, lte, ne, type SQL } from "drizzle-orm";
import { allowedEmails } from "@/features/access/infrastructure/schema";
import { applications } from "@/features/applications/infrastructure/schema";
import type { Database } from "@/shared/db/client";
import { affectedRows, type DbTransaction } from "@/shared/db/rows";
import { user } from "@/shared/db/schema/auth-schema";
import {
  endsAt, LIVE_MAX, needsText, NOTES_PAGE, offerFrom, sortNotes,
  type BoardNews, type BoardView, type Face, type NoteFields, type NoteKind, type NoteView, type Offer, type PastNote,
} from "../domain/board";
import { findMine, photoPath, visible, type Viewer } from "./community-repository";
import { boardAnswers as a, boardNotes as n, boardOffers, memberProfiles as p } from "./schema";

/** Who is looking at the board. `staff` comes from the session, never from the browser. */
export interface BoardViewer extends Viewer {
  staff: boolean;
}

const faceColumns = { userId: p.userId, id: p.id, name: p.name, what: p.what, linkedin: p.linkedin, photoVersion: p.photoVersion, email: user.email };
type FaceRow = Omit<Face, "photo" | "host" | "mine"> & { userId: string; photoVersion: string; email: string };

/** The account's id and email stay on the server. */
const toFace = (row: FaceRow, viewer: Viewer): Face => ({
  id: row.id,
  name: row.name,
  what: row.what,
  linkedin: row.linkedin,
  photo: photoPath(row.id, row.photoVersion),
  host: viewer.owners.includes(row.email.toLowerCase()),
  mine: row.userId === viewer.userId,
});

/** Live notes with their authors. Hidden profiles and people without access take their notes with them. */
const liveNotes = (db: Database, owners: string[], now: Date, ...more: (SQL | undefined)[]) =>
  db
    .select({ note: n, face: faceColumns })
    .from(n)
    .innerJoin(p, eq(p.userId, n.userId))
    .innerJoin(user, eq(user.id, n.userId))
    .leftJoin(allowedEmails, eq(allowedEmails.email, user.email))
    .where(and(gt(n.endsAt, now), visible(owners), ...more));

/** Their answers, newest first, with the same rule. */
const answersTo = (db: Database, owners: string[], noteIds: number[]) =>
  noteIds.length
    ? db
        .select({ answer: a, face: faceColumns })
        .from(a)
        .innerJoin(p, eq(p.userId, a.userId))
        .innerJoin(user, eq(user.id, a.userId))
        .leftJoin(allowedEmails, eq(allowedEmails.email, user.email))
        .where(and(inArray(a.noteId, noteIds), visible(owners)))
        .orderBy(desc(a.createdAt), desc(p.id))
    : Promise.resolve([]);

type NoteRow = Awaited<ReturnType<typeof liveNotes>>[number];
type AnswerRow = Awaited<ReturnType<typeof answersTo>>[number];

/** The one place that decides who reads the words of a hand, and the contact of who asked for it. */
function toNote({ note, face }: NoteRow, answers: AnswerRow[], viewer: BoardViewer): NoteView {
  const mine = note.userId === viewer.userId;
  const isHelp = note.kind === "ayuda";
  const answered = answers.some((r) => r.answer.userId === viewer.userId);
  return {
    id: note.id,
    kind: note.kind as NoteKind,
    text: note.text,
    hint: note.hint,
    join: note.joinable,
    happensAt: note.happensAt?.toISOString() ?? null,
    endsAt: note.endsAt.toISOString(),
    author: toFace(face, viewer),
    mine,
    canRemove: mine || viewer.staff,
    answers: answers.map(({ answer, face: who }) => ({
      who: toFace(who, viewer),
      text: !isHelp || mine || answer.userId === viewer.userId ? answer.text : "",
    })),
    answered,
    contact: isHelp && (answered || mine) ? note.contact : "",
  };
}

function newsFrom(notes: NoteRow[], answers: AnswerRow[], userId: string, now: Date): BoardNews | null {
  const kinds = new Map(notes.filter((r) => r.note.userId === userId).map((r) => [r.note.id, r.note.kind]));
  const fresh = answers.filter((r) => kinds.has(r.answer.noteId) && r.answer.userId !== userId && !r.answer.seenAt);
  if (!fresh.length) return null;
  const hands = fresh.filter((r) => kinds.get(r.answer.noteId) === "ayuda");
  const joined = fresh.filter((r) => ["plan", "cartel"].includes(kinds.get(r.answer.noteId)!)).length;
  return {
    helpers: [...new Set(hands.map((r) => r.face.name))],
    helpNoteId: hands[0]?.answer.noteId ?? null,
    cheers: fresh.length - hands.length - joined,
    joined,
    until: now.toISOString(),
  };
}

async function findOffer(db: Database, userId: string, today: string): Promise<Offer | null> {
  const [apps, answered] = await Promise.all([
    db
      .select({ id: applications.id, estado: applications.estado, estadoDesde: applications.estadoDesde })
      .from(applications)
      .where(and(eq(applications.userId, userId), inArray(applications.estado, ["Entrevista", "Oferta"]))),
    db.select({ key: boardOffers.offerKey }).from(boardOffers).where(eq(boardOffers.userId, userId)),
  ]);
  return offerFrom(apps, answered.map((o) => o.key), today);
}

/**
 * The board as this person may see it. Reads every live note to sort them: each member keeps three at most
 * and all of them expire, so the list stays short.
 */
export async function readBoard(db: Database, viewer: BoardViewer, { pages, now, today }: { pages: number; now: Date; today: string }): Promise<BoardView> {
  const [rows, profile] = await Promise.all([liveNotes(db, viewer.owners, now), findMine(db, viewer)]);
  const answers = await answersTo(db, viewer.owners, rows.map((r) => r.note.id));
  const byNote = Map.groupBy(answers, (r) => r.answer.noteId);
  const answersOf = (id: number) => byNote.get(id) ?? [];
  const sorted = sortNotes(
    rows.map((row) => ({
      row,
      id: row.note.id,
      kind: row.note.kind as NoteKind,
      createdAt: row.note.createdAt,
      answers: answersOf(row.note.id).length,
      mine: row.note.userId === viewer.userId,
    })),
  );
  const view = ({ row }: (typeof sorted)[number]) => toNote(row, answersOf(row.note.id), viewer);
  const notes = sorted.filter((s) => s.kind !== "cartel");
  const published = Boolean(profile?.published);
  const full = !viewer.staff && notes.filter((s) => s.mine).length >= LIVE_MAX;
  return {
    me: {
      published,
      staff: viewer.staff,
      full,
      contact: profile?.linkedin ?? "",
      face: profile && { id: profile.id, name: profile.name, what: profile.what, photo: profile.photo, host: profile.host, mine: true, linkedin: profile.linkedin },
    },
    posters: sorted.filter((s) => s.kind === "cartel").map(view),
    notes: notes.slice(0, pages * NOTES_PAGE).map(view),
    more: notes.length > pages * NOTES_PAGE,
    offer: published && !full ? await findOffer(db, viewer.userId, today) : null,
    news: newsFrom(rows, answers, viewer.userId, now),
  };
}

export type BoardRefusal = "no_profile" | "full" | "gone";

/** The person's published profile, held until the transaction ends so two of their changes never cross. */
async function lockProfile(tx: DbTransaction, userId: string): Promise<boolean> {
  const [row] = await tx.select({ published: p.published }).from(p).where(eq(p.userId, userId)).for("update");
  return Boolean(row?.published);
}

/** Pins a note. With `offerKey`, it is the achievement the app offered, and can be pinned only once. */
export async function insertNote(
  db: Database,
  viewer: BoardViewer,
  { kind, text, hint, join, contact, happensAt }: NoteFields,
  now: Date,
  offerKey?: string,
): Promise<BoardRefusal | null> {
  return db.transaction(async (tx) => {
    if (!(await lockProfile(tx, viewer.userId))) return "no_profile";
    const own = and(eq(n.userId, viewer.userId), gt(n.endsAt, now));
    if (kind === "cartel") await tx.update(n).set({ endsAt: now }).where(and(own, eq(n.kind, "cartel")));
    else if (!viewer.staff) {
      const [live] = await tx.select({ total: count() }).from(n).where(and(own, ne(n.kind, "cartel")));
      if ((live?.total ?? 0) >= LIVE_MAX) return "full";
    }
    if (offerKey !== undefined && !(await insertOffer(tx, viewer.userId, offerKey))) return "gone";
    const [{ insertId }] = await tx
      .insert(n)
      .values({ userId: viewer.userId, kind, text, hint, joinable: join, contact, happensAt, createdAt: now, endsAt: endsAt(kind, now, happensAt) });
    // Whoever makes a plan goes to it.
    if (kind === "plan") await tx.insert(a).values({ noteId: insertId, userId: viewer.userId, createdAt: now, seenAt: now });
    return null;
  });
}

/** False when it was already answered. */
async function insertOffer(tx: DbTransaction, userId: string, offerKey: string): Promise<boolean> {
  const [done] = await tx.select({ key: boardOffers.offerKey }).from(boardOffers).where(and(eq(boardOffers.userId, userId), eq(boardOffers.offerKey, offerKey)));
  if (done) return false;
  await tx.insert(boardOffers).values({ userId, offerKey });
  return true;
}

/** The offer on the table, when `key` is still the one. */
export async function currentOffer(db: Database, userId: string, key: string, today: string): Promise<Offer | null> {
  const offer = await findOffer(db, userId, today);
  return offer?.key === key ? offer : null;
}

export async function dismissOffer(db: Database, userId: string, offerKey: string): Promise<void> {
  await db.insert(boardOffers).values({ userId, offerKey }).onDuplicateKeyUpdate({ set: { offerKey } });
}

/** Answers someone else's live note. Doing it twice changes nothing, or only the words. */
export async function insertAnswer(db: Database, viewer: BoardViewer, noteId: number, text: string, now: Date): Promise<BoardRefusal | "invalid" | null> {
  const mine = await findMine(db, viewer);
  if (!mine?.published) return "no_profile";
  const [row] = await liveNotes(db, viewer.owners, now, eq(n.id, noteId), ne(n.userId, viewer.userId));
  if (!row) return "gone";
  const words = needsText({ kind: row.note.kind as NoteKind, join: row.note.joinable });
  if (words && !text) return "invalid";
  const kept = words ? text : "";
  await db.insert(a).values({ noteId, userId: viewer.userId, text: kept, createdAt: now }).onDuplicateKeyUpdate({ set: { text: kept } });
  return null;
}

/** Takes the person's own answer back. The author of a plan stays in it. */
export async function deleteAnswer(db: Database, userId: string, noteId: number): Promise<void> {
  const [note] = await db.select({ userId: n.userId }).from(n).where(eq(n.id, noteId));
  if (note && note.userId !== userId) await db.delete(a).where(and(eq(a.noteId, noteId), eq(a.userId, userId)));
}

/** Takes someone's answer off a poster. Only posters: those answers are public, the words of a hand are not. */
export async function deletePosterAnswer(db: Database, noteId: number, profileId: number): Promise<void> {
  const [row] = await db
    .select({ userId: p.userId })
    .from(n)
    .innerJoin(p, eq(p.id, profileId))
    .where(and(eq(n.id, noteId), eq(n.kind, "cartel")));
  if (row) await db.delete(a).where(and(eq(a.noteId, noteId), eq(a.userId, row.userId)));
}

/** Deletes a note with its answers: the person's own, or any for the team. */
export async function deleteNote(db: Database, viewer: BoardViewer, noteId: number): Promise<boolean> {
  return affectedRows(await db.delete(n).where(and(eq(n.id, noteId), viewer.staff ? undefined : eq(n.userId, viewer.userId)))) > 0;
}

/** Takes down the person's own help note because it is solved. */
export async function endHelp(db: Database, userId: string, noteId: number, now: Date): Promise<boolean> {
  const own = and(eq(n.id, noteId), eq(n.userId, userId), eq(n.kind, "ayuda"), gt(n.endsAt, now));
  return affectedRows(await db.update(n).set({ endsAt: now }).where(own)) > 0;
}

/** Marks as seen what others answered on the person's notes up to `until`. */
export async function markSeen(db: Database, userId: string, until: Date, now: Date): Promise<void> {
  const own = db.select({ id: n.id }).from(n).where(eq(n.userId, userId));
  await db.update(a).set({ seenAt: now }).where(and(inArray(a.noteId, own), isNull(a.seenAt), lte(a.createdAt, until)));
}

/** The latest achievements and tips of a visible person that came off by themselves. */
export async function listPastNotes(db: Database, viewer: Viewer, profileId: number, now: Date): Promise<PastNote[]> {
  const rows = await db
    .select({ id: n.id, text: n.text, createdAt: n.createdAt })
    .from(n)
    .innerJoin(p, eq(p.userId, n.userId))
    .innerJoin(user, eq(user.id, n.userId))
    .leftJoin(allowedEmails, eq(allowedEmails.email, user.email))
    .where(and(eq(p.id, profileId), visible(viewer.owners), lte(n.endsAt, now), inArray(n.kind, ["logro", "dato"])))
    .orderBy(desc(n.createdAt), desc(n.id))
    .limit(6);
  return rows.map(({ createdAt, ...row }) => ({ ...row, pinnedAt: createdAt.toISOString() }));
}

/** A hand someone offered and the person has not seen yet, for the daily email. Without its words: those are read on the board. */
export interface PendingHand {
  key: string;
  helper: string;
  text: string;
}

export async function pendingHands(db: Database, viewer: Viewer, now: Date): Promise<PendingHand[]> {
  const rows = await liveNotes(db, viewer.owners, now, eq(n.userId, viewer.userId), eq(n.kind, "ayuda"));
  const answers = await answersTo(db, viewer.owners, rows.map((r) => r.note.id));
  const texts = new Map(rows.map((r) => [r.note.id, r.note.text]));
  return answers
    .filter((r) => !r.answer.seenAt)
    .map((r) => ({ key: `hand:${r.answer.noteId}:${r.face.id}`, helper: r.face.name, text: texts.get(r.answer.noteId)! }));
}
