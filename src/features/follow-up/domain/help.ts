import { NOTE_MAX_LENGTH } from "./note";

/** What a member can ask their mentor for help with, from a reminder answer. */
export type HelpTopic = "test" | "offer" | "interview";

/** Company and role names longer than this are cut, so a request stays one readable line. */
export const HELP_LABEL_MAX = 120;

const TOPICS: readonly HelpTopic[] = ["test", "offer", "interview"];

const isTopic = (value: unknown): value is HelpTopic => TOPICS.includes(value as HelpTopic);

/** "Globant (Frontend Dev)", or whichever name is there, or a plain phrase. */
function subject(empresa: string, puesto: string): string {
  const company = empresa.trim().slice(0, HELP_LABEL_MAX);
  const role = puesto.trim().slice(0, HELP_LABEL_MAX);
  if (company && role) return `${company} (${role})`;
  return company || role || "una postulación";
}

const REQUEST: Record<HelpTopic, (who: string) => string> = {
  test: (who) => `Pidió ayuda con la prueba técnica de ${who}.`,
  offer: (who) => `Pidió ayuda para negociar la oferta de ${who}.`,
  interview: (who) => `Le fue mal en la entrevista con ${who} y quiere preparar la próxima.`,
};

/**
 * The text the member's recruiter reads in Seguimiento, written on the server from what the member sent.
 * Returns "invalid" for an unknown topic, values that are not text, or a note longer than a staff note may be.
 */
export function validateHelpRequest(topic: unknown, empresa: unknown, puesto: unknown, note: unknown): string | "invalid" {
  if (!isTopic(topic) || typeof empresa !== "string" || typeof puesto !== "string" || typeof note !== "string") return "invalid";
  const words = note.trim();
  if (words.length > NOTE_MAX_LENGTH) return "invalid";
  const request = REQUEST[topic](subject(empresa, puesto));
  return words ? `${request}\n\nEn sus palabras: ${words}` : request;
}
