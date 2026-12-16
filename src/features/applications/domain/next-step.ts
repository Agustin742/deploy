import { NEVER } from "@/features/reminders/domain/answers";
import type { Application, Interview, MatchSuccess } from "@/features/state/domain/types";

/** The path of a process that moves forward, in order. */
export const STAGES = ["Por postular", "Postulado", "En revisión", "Entrevista", "Prueba técnica", "Oferta"] as const;

export interface Question {
  key: string;
  label: string;
  hint: string;
}

/** What to find out before an interview; the keys are the ones saved in `pre`. */
export const PREP: readonly Question[] = [
  { key: "quien", label: "¿Quién te entrevista?", hint: "Nombre, cargo, LinkedIn" },
  { key: "formato", label: "¿Cómo va a ser?", hint: "Formato, duración, Meet o presencial" },
  { key: "etapas", label: "¿Cuántas etapas tiene el proceso?", hint: "Y qué viene después" },
  { key: "puesto", label: "¿Qué esperan del puesto?", hint: "En los primeros meses" },
  { key: "empresa", label: "¿Qué hace la empresa?", hint: "Novedades recientes y cultura" },
  { key: "salario", label: "¿Cuál es el rango salarial?", hint: "Y el tipo de contratación" },
  { key: "modalidad", label: "¿Cómo se trabaja?", hint: "Modalidad, horarios y zona horaria" },
  { key: "preguntas", label: "¿Qué les querés preguntar vos?", hint: "Dos o tres preguntas alcanzan" },
];

/** What to write down after an interview; the keys are fields of `Interview`. */
export const AFTER_INTERVIEW: readonly (Question & { key: keyof Interview })[] = [
  { key: "preguntas", label: "¿Qué te preguntaron?", hint: "Una pregunta por línea" },
  { key: "respondi", label: "¿Cómo respondiste?", hint: "Y qué responderías distinto" },
  { key: "prep", label: "¿Cómo te preparaste?", hint: "" },
  { key: "feedback", label: "¿Te dieron feedback?", hint: "" },
  { key: "aprendi", label: "¿Qué te resultó más útil?", hint: "" },
  { key: "proximo", label: "¿Cuál es el próximo paso?", hint: "" },
];

export const isPrepKnown = (a: Application, key: string): boolean => Boolean(a.pre?.[key]?.ok || a.pre?.[key]?.txt?.trim());

export const prepLeft = (a: Application): number => PREP.filter((q) => !isPrepKnown(a, q.key)).length;

/** Notes that can only be written once the interview happened. */
export const hasNotes = (i: Interview): boolean => [i.preguntas, i.respondi, i.feedback, i.aprendi].some((v) => v?.trim());

/** Newest first; interviews without a date go last. */
export const byNewest = (list: readonly Interview[]): Interview[] =>
  [...list].sort((x, y) => (y.fecha ?? "").localeCompare(x.fecha ?? ""));

export const upcomingInterview = (a: Application, today: string): Interview | undefined =>
  byNewest(a.entrevistas ?? [])
    .filter((i) => (i.fecha ?? "") >= today && !hasNotes(i))
    .at(-1);

export const missingSkills = (match: MatchSuccess | null): string[] => (match ? match.hardX.concat(match.softX) : []);

/** The one thing the detail screen asks for. */
export type NextStep =
  | { kind: "checkMatch" | "apply" | "reply" | "schedule" | "when" | "test" | "offer" | "decided" | "learn" | "writeAgain" }
  | { kind: "prepare"; interviewId: string; fecha: string; question: Question | null }
  | { kind: "howWasIt"; interviewId: string };

export function nextStep(a: Application, today: string): NextStep {
  switch (a.estado) {
    case "Por postular":
      return { kind: a.jd.trim() ? "apply" : "checkMatch" };
    case "Postulado":
      return { kind: "reply" };
    case "En revisión":
      return { kind: "schedule" };
    case "Entrevista": {
      const next = upcomingInterview(a, today);
      if (next) {
        const question = PREP.find((q) => !isPrepKnown(a, q.key)) ?? null;
        return { kind: "prepare", interviewId: next.id, fecha: next.fecha ?? "", question };
      }
      const last = byNewest(a.entrevistas ?? []).find((i) => i.fecha);
      return last && !hasNotes(last) ? { kind: "howWasIt", interviewId: last.id } : { kind: "when" };
    }
    case "Prueba técnica":
      return { kind: "test" };
    case "Oferta":
      return { kind: a.recordarDesde === NEVER ? "decided" : "offer" };
    case "Rechazado":
      return { kind: "learn" };
    default:
      return { kind: "writeAgain" };
  }
}
