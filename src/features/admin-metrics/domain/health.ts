/** How a member is doing, at a glance. */
export type Health = "on_track" | "attention" | "inactive";

/** Why a member is not on track; null when they are. */
export type HealthReason = "never_back" | "inactive" | "away" | "no_apps" | "behind_goal" | null;

/** No activity for this many days or more: needs attention. */
export const AWAY_DAYS = 7;
/** No activity for more than this many days: inactive. */
export const INACTIVE_DAYS = 14;

/**
 * Application stages the owner reads: the 8 statuses folded into the steps of a search.
 * Order is the order of a process, so a stacked bar reads left (not sent) to right (closed).
 */
export const STAGES = [
  { key: "draft", label: "Sin enviar", statuses: ["Por postular"] },
  { key: "waiting", label: "Esperando respuesta", statuses: ["Postulado", "Sin respuesta"] },
  { key: "active", label: "En proceso", statuses: ["En revisión", "Entrevista", "Prueba técnica"] },
  { key: "offer", label: "Oferta", statuses: ["Oferta"] },
  { key: "rejected", label: "Rechazada", statuses: ["Rechazado"] },
] as const;

export type StageKey = (typeof STAGES)[number]["key"];
export type StageCounts = Record<StageKey, number>;

/** Statuses in the order a process moves forward; the furthest one reached is the member's best step. */
const PROGRESS = ["Postulado", "En revisión", "Entrevista", "Prueba técnica", "Oferta"];

export function stageCounts(apps: ReadonlyArray<{ estado: string }>): StageCounts {
  const counts = Object.fromEntries(STAGES.map((s) => [s.key, 0])) as StageCounts;
  for (const a of apps) {
    const stage = STAGES.find((s) => (s.statuses as readonly string[]).includes(a.estado));
    if (stage) counts[stage.key] += 1;
  }
  return counts;
}

/** The most advanced status among the applications ("Oferta" beats "Entrevista"), or null. */
export function furthestStatus(apps: ReadonlyArray<{ estado: string }>): string | null {
  const best = Math.max(-1, ...apps.map((a) => PROGRESS.indexOf(a.estado)));
  return best < 0 ? null : PROGRESS[best];
}

/** Applications a member should have sent by `now` to reach the monthly goal at an even pace. */
export function expectedByNow(goal: number, now: Date): number {
  if (goal <= 0) return 0;
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return (goal * now.getDate()) / daysInMonth;
}

/**
 * Health from the days since the last activity, whether anything was ever sent, and the monthly pace. Lenient on pace: only below
 * half of the expected count is "behind", so a slow week does not flag anyone.
 */
export function healthOf(
  m: { daysInactive: number | null; goal: number; sentThisMonth: number; sentTotal: number; daysSinceJoined: number },
  now: Date,
): { health: Health; reason: HealthReason } {
  if (m.daysInactive === null) return { health: "inactive", reason: "never_back" };
  if (m.daysInactive > INACTIVE_DAYS) return { health: "inactive", reason: "inactive" };
  if (m.daysInactive >= AWAY_DAYS) return { health: "attention", reason: "away" };
  // Coming in without ever sending an application is not progress, after a first week to settle in.
  if (m.sentTotal === 0 && m.daysSinceJoined >= AWAY_DAYS) return { health: "attention", reason: "no_apps" };
  if (m.goal > 0 && m.sentThisMonth < Math.floor(expectedByNow(m.goal, now) / 2)) return { health: "attention", reason: "behind_goal" };
  return { health: "on_track", reason: null };
}
