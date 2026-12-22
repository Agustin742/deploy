import { isValidEmail, normalizeEmail } from "@/features/access/domain/email";
import { linkedinAddress } from "./member-profile";

/** What a note is for. The person picks it; "cartel" is only for the team. */
export type NoteKind = "logro" | "ayuda" | "dato" | "plan" | "cartel";
export const MEMBER_KINDS = ["logro", "ayuda", "dato", "plan"] as const satisfies readonly NoteKind[];

export const NOTE_MAX = 160;
export const ANSWER_MAX = 160;
/** Notes a member may have on the board at once. The team has no limit. */
export const LIVE_MAX = 3;
/** Notes per page of the board. */
export const NOTES_PAGE = 20;
/** Unanswered help notes that go before everything else. */
const HELP_FIRST = 2;

const DAY = 86_400_000;
const LIFE_DAYS: Record<Exclude<NoteKind, "plan">, number> = { cartel: 7, ayuda: 14, logro: 30, dato: 60 };

/** When a note comes off by itself: when its date passes, or after the time of its kind. */
export function endsAt(kind: NoteKind, from: Date, happensAt: Date | null): Date {
  return happensAt ?? new Date(from.getTime() + (kind === "plan" ? 0 : LIFE_DAYS[kind]) * DAY);
}

export interface Sortable {
  id: number;
  kind: NoteKind;
  createdAt: Date;
  answers: number;
  mine: boolean;
}

/** The oldest help nobody answered, then everything from newest to oldest. Cheers never move a note. */
export function sortNotes<T extends Sortable>(notes: readonly T[]): T[] {
  const newest = [...notes].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id);
  const alone = newest.filter((n) => n.kind === "ayuda" && !n.answers && !n.mine).slice(-HELP_FIRST).reverse();
  return [...alone, ...newest.filter((n) => !alone.includes(n))];
}

export interface NoteFields {
  kind: NoteKind;
  text: string;
  /** What a poster asks or invites to; '' on the rest. */
  hint: string;
  /** A poster people join instead of answering. */
  join: boolean;
  /** How whoever helps can reach the author; '' on every other kind. */
  contact: string;
  happensAt: Date | null;
}

/** One line of text up to `max`, or '' when there is none or it is too long. */
export function line(value: unknown, max: number): string {
  const text = typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
  return text.length <= max ? text : "";
}

const CONTACT_MAX = 300;
/** Stricter than the sign-in check, because this one becomes a link: no web address or mail parameters inside. */
const PLAIN_EMAIL = /^[\w.+'-]+@[\w.-]+$/;

/** A LinkedIn address or an email, ready to store; null for anything else. */
export function checkContact(value: unknown): string | null {
  const text = line(value, CONTACT_MAX);
  if (!text) return null;
  if (isValidEmail(text) && PLAIN_EMAIL.test(text)) return normalizeEmail(text);
  const address = linkedinAddress(text);
  return address && address.length <= CONTACT_MAX ? address : null;
}

const isKind = (v: unknown): v is NoteKind => v === "cartel" || MEMBER_KINDS.some((k) => k === v);

/** Cleans what someone wants to pin, or null when something is missing or wrong. */
export function checkNote(input: unknown, now: Date): NoteFields | null {
  const raw = (input ?? {}) as Record<string, unknown>;
  const text = line(raw.text, NOTE_MAX);
  if (!isKind(raw.kind) || !text) return null;
  const kind = raw.kind;
  const join = kind === "cartel" && raw.join === true;
  const contact = kind === "ayuda" ? checkContact(raw.contact) : "";
  if (contact === null) return null;
  let happensAt: Date | null = null;
  if (kind === "plan" || join) {
    happensAt = new Date(typeof raw.at === "string" ? raw.at : "");
    const wait = happensAt.getTime() - now.getTime();
    if (!(wait > 0 && wait <= 366 * DAY)) return null;
  }
  return { kind, text, hint: kind === "cartel" ? line(raw.hint, NOTE_MAX) : "", join, contact, happensAt };
}

const WEB = /(?<![@\w.-])(?:https?:\/\/[^\s]+|(?:[a-z0-9-]+\.)+(?:com|org|net|dev|io|app|ai|co|me|tv|edu|gov|ar|cl|uy|mx|es)(?:\/[^\s]*)?(?![\w-]))/gi;

/** The text cut into plain parts and web addresses, so a tip can be opened. Only http(s) ever becomes a link. */
export function splitLinks(text: string): { text: string; href: string | null }[] {
  const parts: { text: string; href: string | null }[] = [];
  let from = 0;
  for (const match of text.matchAll(WEB)) {
    const address = match[0].replace(/[.,;:!?)"']+$/, "");
    if (match.index > from) parts.push({ text: text.slice(from, match.index), href: null });
    parts.push({ text: address, href: /^https?:/i.test(address) ? address : `https://${address}` });
    from = match.index + address.length;
  }
  if (from < text.length) parts.push({ text: text.slice(from), href: null });
  return parts;
}

/** Whether answering this note takes words: a hand offered, or an answer to a poster. */
export const needsText = (note: { kind: NoteKind; join: boolean }) => note.kind === "ayuda" || (note.kind === "cartel" && !note.join);

const OFFER_TEXT: Record<string, string> = { Entrevista: "Conseguí una entrevista", Oferta: "Me llegó una oferta" };
const OFFER_DAYS = 14;

export interface Offer {
  key: string;
  text: string;
}

/** The latest good news of the person's search that the app has not offered to pin yet. Never names the company. */
export function offerFrom(apps: readonly { id: string; estado: string; estadoDesde: string }[], answered: readonly string[], today: string): Offer | null {
  const since = new Date(Date.parse(today) - OFFER_DAYS * DAY).toISOString().slice(0, 10);
  const [app] = apps
    .filter((a) => OFFER_TEXT[a.estado] && a.estadoDesde >= since && a.estadoDesde <= today && !answered.includes(`${a.id}:${a.estado}`))
    .sort((a, b) => b.estadoDesde.localeCompare(a.estadoDesde));
  return app ? { key: `${app.id}:${app.estado}`, text: OFFER_TEXT[app.estado]! } : null;
}

/** Who someone is on the board: what their published profile says, never the account. */
export interface Face {
  id: number;
  name: string;
  what: string;
  photo: string | null;
  host: boolean;
  mine: boolean;
  linkedin: string;
}

export interface NoteAnswer {
  who: Face;
  /** Public on a poster. On a help note, only its two people get it; '' for everyone else. */
  text: string;
}

export interface NoteView {
  id: number;
  kind: NoteKind;
  text: string;
  hint: string;
  join: boolean;
  /** ISO dates. */
  happensAt: string | null;
  endsAt: string;
  author: Face;
  mine: boolean;
  canRemove: boolean;
  /** Newest first. */
  answers: NoteAnswer[];
  answered: boolean;
  /** The author's contact, only for whoever offered a hand; '' otherwise. */
  contact: string;
}

/** What happened on the person's notes since they last looked. */
export interface BoardNews {
  helpers: string[];
  /** The help note to open. */
  helpNoteId: number | null;
  cheers: number;
  joined: number;
  /** ISO time of the reading, so marking it as seen never covers something newer. */
  until: string;
}

export interface BoardView {
  me: { published: boolean; staff: boolean; full: boolean; contact: string; face: Face | null };
  /** One per person of the team, newest first. */
  posters: NoteView[];
  notes: NoteView[];
  more: boolean;
  offer: Offer | null;
  news: BoardNews | null;
}

/** A note that already came off, for its author's profile. */
export interface PastNote {
  id: number;
  text: string;
  pinnedAt: string;
}
