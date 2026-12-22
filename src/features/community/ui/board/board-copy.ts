import type { Face, NoteAnswer, NoteKind } from "../../domain/board";
import type { BoardError } from "../../infrastructure/board-actions";

export const KIND_LABEL: Record<Exclude<NoteKind, "cartel">, string> = {
  logro: "Un logro",
  ayuda: "Pido una mano",
  dato: "Un dato",
  plan: "¿Quién se suma?",
};

export const ERROR_TEXT: Record<BoardError, string> = {
  unauthorized: "Tu sesión terminó. Volvé a entrar.",
  invalid: "Falta algún dato, o hay uno para corregir.",
  no_profile: "Para participar del corcho, primero publicá tu perfil.",
  full: "Ya tenés 3 notas pegadas. Despegá una para pegar otra.",
  gone: "Esa nota ya no está en el corcho.",
  failed: "No pudimos guardar el cambio. Intentá de nuevo.",
};

export const firstName = (name: string) => name.split(" ")[0]!;

const listing = new Intl.ListFormat("es", { type: "conjunction" });
export const joinNames = (names: string[]) => listing.format(names);

/** "Camila, Hugo y 3 más", with "vos" for the person reading. */
export function peopleText(answers: readonly NoteAnswer[]): string {
  const names = answers.map(({ who }) => (who.mine ? "vos" : firstName(who.name)));
  return names.length > 3 ? joinNames([...names.slice(0, 2), `${names.length - 2} más`]) : joinNames(names);
}

/** "Jueves, 24 de diciembre, 19:00", in the reader's own time. */
export function whenText(iso: string): string {
  const text = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const dayText = (iso: string) => new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long" }).format(new Date(iso));

/** How to write to someone: their LinkedIn or an email. */
export const contactLink = (contact: string) =>
  contact.includes("@") && !contact.startsWith("http") ? { href: `mailto:${contact}`, label: "Escribirle un mail" } : { href: contact, label: "Escribirle por LinkedIn" };

export type { Face };
