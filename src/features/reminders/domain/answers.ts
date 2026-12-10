import { applyAppEdit } from "@/features/applications/domain/edit";
import type { HelpTopic } from "@/features/follow-up/domain/help";
import type { AppState, Application } from "@/features/state/domain/types";
import { addDays } from "@/shared/lib/dates";
import type { Reminder, ReminderKind } from "./rules";

/** A snooze that never ends: the member closed the question for good (an offer accepted or declined). */
export const NEVER = "9999-12-31";

type GiveBackKind = "followUp" | "feedbackRequest" | "note" | "celebrate";

export interface ReminderAnswer {
  id: string;
  label: string;
  /** The likely answer, shown solid. Exactly one per kind, listed first. */
  primary?: boolean;
  /** The status the application moves to. */
  estado?: string;
  /** Ask again after this many days. */
  snoozeDays?: number;
  /** Never ask about this application again. */
  never?: boolean;
  /** Written in the interview the question is about, so it is not asked again. */
  feedback?: string;
  giveBack?: GiveBackKind;
  /** Tells the member's mentor they asked for help with this. */
  help?: HelpTopic;
}

/** What an answer hands back to the member, shown in place of the question. */
export type GiveBack =
  | { kind: "message"; purpose: "followUp" | "feedbackRequest"; text: string }
  | { kind: "note"; appId: string; interviewId: string }
  | { kind: "celebrate"; empresa: string }
  | { kind: "help"; topic: HelpTopic };

const rejected: ReminderAnswer = { id: "rejected", label: "Me rechazaron", estado: "Rechazado", giveBack: "feedbackRequest" };
const nothingYet: ReminderAnswer = { id: "nothing", label: "Nada todavía", primary: true, snoozeDays: 7 };

const ANSWERS: Record<ReminderKind, ReminderAnswer[]> = {
  apply: [
    { id: "applied", label: "Sí, me postulé", primary: true, estado: "Postulado" },
    { id: "later", label: "Todavía no", snoozeDays: 3 },
    { id: "dropped", label: "Ya no me interesa", estado: "Rechazado" },
  ],
  reply: [nothingYet, { id: "called", label: "Me contactaron", estado: "En revisión" }, rejected],
  nudge: [
    { id: "write", label: "Escribirles", primary: true, snoozeDays: 7, giveBack: "followUp" },
    { id: "wrote", label: "Ya les escribí", snoozeDays: 7 },
    { id: "called", label: "Me contactaron", estado: "En revisión" },
    rejected,
  ],
  close: [
    { id: "noAnswer", label: "Sí, cerrala", primary: true, estado: "Sin respuesta" },
    { id: "wait", label: "Sigo esperando", snoozeDays: 7 },
    { id: "called", label: "Me contactaron", estado: "En revisión" },
  ],
  review: [nothingYet, { id: "interview", label: "Me llamaron a entrevista", estado: "Entrevista" }, rejected],
  interview: [
    { id: "good", label: "Bien", primary: true, feedback: "Me fue bien" },
    { id: "bad", label: "No tan bien", feedback: "Me fue mal", giveBack: "note" },
    { id: "test", label: "Me pasaron a prueba técnica", estado: "Prueba técnica" },
    rejected,
  ],
  afterInterview: [
    nothingYet,
    { id: "test", label: "Me pasaron a prueba técnica", estado: "Prueba técnica" },
    { id: "offer", label: "¡Me hicieron una oferta!", estado: "Oferta" },
    rejected,
  ],
  test: [
    { id: "delivered", label: "Sí, la entregué", primary: true, snoozeDays: 7 },
    { id: "notYet", label: "Todavía no", snoozeDays: 2 },
    { id: "help", label: "Necesito ayuda", snoozeDays: 2, help: "test" },
  ],
  testResult: [
    nothingYet,
    { id: "interview", label: "Me llamaron a otra entrevista", estado: "Entrevista" },
    { id: "offer", label: "¡Me hicieron una oferta!", estado: "Oferta" },
    rejected,
  ],
  offer: [
    { id: "accepted", label: "¡La acepté!", primary: true, never: true, giveBack: "celebrate" },
    { id: "negotiating", label: "Estoy negociando", snoozeDays: 3 },
    { id: "negotiate", label: "Ayudame a negociar", snoozeDays: 3, help: "offer" },
    { id: "declined", label: "La rechacé", never: true },
  ],
};

export const answersFor = (kind: ReminderKind): readonly ReminderAnswer[] => ANSWERS[kind];

const greeting = (a: Application) => a.reclutador.trim() || (a.empresa.trim() ? `equipo de ${a.empresa.trim()}` : "");
const role = (a: Application) => a.puesto.trim() || "la búsqueda";
const at = (a: Application) => (a.empresa.trim() ? ` en ${a.empresa.trim()}` : "");

/** A follow-up message the member can copy, written from what they already saved. */
export const followUpMessage = (a: Application): string =>
  `Hola ${greeting(a)}, ¿cómo estás? Hace unos días me postulé para ${role(a)}${at(a)} y quería saber si hay novedades sobre el proceso. Sigo con muchas ganas de sumarme. ¡Gracias!`.replace(
    "Hola ,",
    "Hola,",
  );

/** A short note asking for feedback after a rejection. */
export const feedbackRequestMessage = (a: Application): string =>
  `Hola ${greeting(a)}, gracias por avisarme sobre ${role(a)}${at(a)}. Si hay un momento, me ayudaría mucho saber qué podría mejorar para las próximas oportunidades. ¡Muchas gracias!`.replace(
    "Hola ,",
    "Hola,",
  );

function giveBackFor(kind: GiveBackKind, a: Application, reminder: Reminder): GiveBack | undefined {
  switch (kind) {
    case "followUp":
      return { kind: "message", purpose: "followUp", text: followUpMessage(a) };
    case "feedbackRequest":
      return { kind: "message", purpose: "feedbackRequest", text: feedbackRequestMessage(a) };
    case "note":
      return reminder.interviewId ? { kind: "note", appId: a.id, interviewId: reminder.interviewId } : undefined;
    case "celebrate":
      return { kind: "celebrate", empresa: a.empresa };
  }
}

/**
 * Applies one answer: moves the status (applyAppEdit stamps its day and lifts any snooze), snoozes the question,
 * or writes the interview's feedback. Returns what to hand back to the member; a help answer hands back `help`, and the
 * caller tells the mentor. An unknown answer changes nothing.
 */
export function answerReminder(
  state: AppState,
  reminder: Reminder,
  answerId: string,
  today: string,
): { state: AppState; giveBack?: GiveBack } {
  const answer = ANSWERS[reminder.kind].find((a) => a.id === answerId);
  const app = state.apps.find((a) => a.id === reminder.appId);
  if (!answer || !app) return { state };

  const id = app.id;
  let next = state;
  if (answer.estado) next = applyAppEdit(next, id, "estado", answer.estado, today);
  if (answer.snoozeDays) next = applyAppEdit(next, id, "recordarDesde", addDays(today, answer.snoozeDays), today);
  if (answer.never) next = applyAppEdit(next, id, "recordarDesde", NEVER, today);
  if (answer.feedback && reminder.interviewId) {
    next = applyAppEdit(next, id, `ent:${reminder.interviewId}:feedback`, answer.feedback, today);
  }
  const giveBack: GiveBack | undefined = answer.help
    ? { kind: "help", topic: answer.help }
    : answer.giveBack
      ? giveBackFor(answer.giveBack, app, reminder)
      : undefined;
  return giveBack ? { state: next, giveBack } : { state: next };
}
