import { hasCv } from "@/features/matching/domain/engine";
import { isSent } from "@/features/plan/domain/metrics";
import type { AppState } from "@/features/state/domain/types";
import { computeSummary, type Summary } from "@/features/summary/domain/summary";
import { addDays, iso, mondayOf } from "@/shared/lib/dates";

/** Weeks shown in the member's activity chart, the current one last. */
export const DETAIL_WEEKS = 12;

export interface MemberEvent {
  type: string;
  createdAt: Date;
}

export interface WeekActivity {
  monday: string;
  sent: number;
  logins: number;
  cvUploads: number;
  reports: number;
}

export interface NameCount {
  name: string;
  count: number;
}

/**
 * What the owner sees about one member: counts and categories only. The member's free text (CV, job
 * descriptions, notes, interview answers, contacts) is read to compute this and never leaves it.
 */
export interface UserDetail {
  /** The same numbers the member sees on their own Resumen tab. */
  summary: Summary;
  weeks: WeekActivity[];
  totals: { logins: number; cvUploads: number; reports: number };
  interviews: NameCount[];
  objectives: NameCount[];
  onboarding: { cv: boolean; headline: boolean; goal: boolean; base: boolean; brand: boolean; modules: number; modulesTotal: number };
  records: { posts: number; red: number; tiempos: number; revisiones: number; metricas: number; empleadores: number; experimentos: number; descansos: number };
  searchDaysThisMonth: number;
}

const filled = (record: object) => Object.values(record).some((v) => String(v ?? "").trim() !== "");

/** Counts per name, most frequent first, then alphabetical; empty names fall under `fallback`. */
function countBy(values: Array<string | undefined>, fallback: string): NameCount[] {
  const totals = new Map<string, number>();
  for (const value of values) {
    const name = value?.trim() || fallback;
    totals.set(name, (totals.get(name) ?? 0) + 1);
  }
  return [...totals]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "es"));
}

/** One member's metrics from their state and activity events. `now` replaces the global clock. */
export function computeUserDetail(state: AppState, events: MemberEvent[], now: Date): UserDetail {
  const today = iso(now);
  const current = mondayOf(today);
  const mondays = Array.from({ length: DETAIL_WEEKS }, (_, i) => addDays(current, -7 * (DETAIL_WEEKS - 1 - i)));
  const eventWeek = events.map((e) => ({ type: e.type, monday: mondayOf(iso(e.createdAt)) }));
  const sent = state.apps.filter(isSent);
  const count = (type: string) => events.filter((e) => e.type === type).length;
  const weekCount = (monday: string, type: string) => eventWeek.filter((e) => e.monday === monday && e.type === type).length;
  const checkedDays = new Set(Object.values(state.checks[today.slice(0, 7)] ?? {}).flat());

  return {
    summary: computeSummary(state, today),
    weeks: mondays.map((monday) => ({
      monday,
      sent: sent.filter((a) => a.fecha && mondayOf(a.fecha) === monday).length,
      logins: weekCount(monday, "login"),
      cvUploads: weekCount(monday, "cv_upload"),
      reports: weekCount(monday, "report_saved"),
    })),
    totals: { logins: count("login"), cvUploads: count("cv_upload"), reports: count("report_saved") },
    interviews: countBy(
      state.apps.flatMap((a) => (a.entrevistas ?? []).map((i) => i.etapa)),
      "Sin etapa",
    ),
    objectives: countBy(
      state.objetivos.map((o) => o.estado),
      "Sin estado",
    ),
    onboarding: {
      cv: hasCv(state.profile),
      headline: state.profile.headline.trim() !== "",
      goal: state.goalSet,
      base: filled(state.base),
      brand: filled(state.marca),
      modules: Object.values(state.mods).filter(Boolean).length,
      modulesTotal: Object.keys(state.mods).length,
    },
    records: {
      posts: state.posts.length,
      red: state.red.length,
      tiempos: state.tiempos.length,
      revisiones: state.revisiones.length,
      metricas: state.metricas.length,
      empleadores: state.empleadores.length,
      experimentos: state.experimentos.length,
      descansos: state.descansos.length,
    },
    searchDaysThisMonth: checkedDays.size,
  };
}
