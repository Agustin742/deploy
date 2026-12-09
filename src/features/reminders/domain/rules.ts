import type { Application } from "@/features/state/domain/types";
import { parseD } from "@/shared/lib/dates";

/** What a reminder asks about. The view turns each kind into a question; `answersFor` lists its answers. */
export type ReminderKind =
  | "apply"
  | "reply"
  | "nudge"
  | "close"
  | "review"
  | "interview"
  | "afterInterview"
  | "test"
  | "testResult"
  | "offer";

export interface Reminder {
  kind: ReminderKind;
  appId: string;
  /** The interview a "how did it go" question is about. */
  interviewId?: string;
  empresa: string;
  puesto: string;
  estado: string;
  /** Days in the current status, or since the interview for `interview`. */
  days: number;
}

/** The card shows this many; the rest wait behind "Ver todas". */
export const VISIBLE_REMINDERS = 3;

/** Asking about an interview makes sense the day after it, for about a week. */
const INTERVIEW_WINDOW_DAYS = 6;

/** Lower asks first: what is closest to a job comes before what is still waiting. */
const PRIORITY: Record<ReminderKind, number> = {
  interview: 0,
  offer: 1,
  test: 2,
  testResult: 2,
  afterInterview: 3,
  review: 4,
  close: 5,
  nudge: 6,
  reply: 7,
  apply: 8,
};

const DAY_MS = 86_400_000;
const daysBetween = (from: string, to: string): number => Math.round((parseD(to).getTime() - parseD(from).getTime()) / DAY_MS);

/** Which question, if any, the status and the days in it call for. Interviews are handled apart. */
function kindByTime(estado: string, days: number): ReminderKind | null {
  switch (estado) {
    case "Por postular":
      return days >= 3 ? "apply" : null;
    case "Postulado":
      if (days >= 21) return "close";
      if (days >= 14) return "nudge";
      return days >= 7 ? "reply" : null;
    case "En revisión":
      return days >= 7 ? "review" : null;
    case "Prueba técnica":
      if (days >= 12) return "testResult";
      return days >= 5 ? "test" : null;
    case "Oferta":
      return days >= 3 ? "offer" : null;
    default:
      return null;
  }
}

function reminderFor(a: Application, today: string): Reminder | null {
  if (a.recordarDesde && a.recordarDesde > today) return null;
  const since = a.estadoDesde || a.fecha;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(since)) return null;
  const base = { appId: a.id, empresa: a.empresa, puesto: a.puesto, estado: a.estado };

  if (a.estado === "Entrevista") {
    const dated = (a.entrevistas ?? []).filter((i) => /^\d{4}-\d{2}-\d{2}$/.test(i.fecha ?? ""));
    const pending = dated
      .filter((i) => !i.feedback?.trim())
      .map((i) => ({ i, days: daysBetween(i.fecha!, today) }))
      .filter(({ days }) => days >= 1 && days <= INTERVIEW_WINDOW_DAYS)
      .sort((x, y) => x.days - y.days)[0];
    if (pending) return { ...base, kind: "interview", interviewId: pending.i.id, days: pending.days };
    // A week after the last interview (or the status change, without one), ask whether an answer came.
    const last = dated.reduce((max, i) => (i.fecha! > max ? i.fecha! : max), since);
    const days = daysBetween(last, today);
    return days >= 7 ? { ...base, kind: "afterInterview", days } : null;
  }

  const days = daysBetween(since, today);
  const kind = kindByTime(a.estado, days);
  return kind ? { ...base, kind, days } : null;
}

/** Every question the member's applications call for today, most important first, then the longest waiting. */
export function computeReminders(apps: readonly Application[], today: string): Reminder[] {
  return apps
    .map((a) => reminderFor(a, today))
    .filter((r): r is Reminder => r !== null)
    .sort((x, y) => PRIORITY[x.kind] - PRIORITY[y.kind] || y.days - x.days);
}
