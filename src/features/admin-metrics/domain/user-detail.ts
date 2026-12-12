import { hasCv } from "@/features/matching/domain/engine";
import { VARS } from "@/features/plan/domain/indicators";
import { isSent } from "@/features/plan/domain/metrics";
import { areaProgress, type AreaProgress } from "@/features/plan/domain/radar";
import type { AppState } from "@/features/state/domain/types";
import { computeSummary, type Summary } from "@/features/summary/domain/summary";
import { addDays, iso, mondayOf } from "@/shared/lib/dates";
import { expectedByNow, furthestStatus, healthOf, stageCounts, type Health, type HealthReason, type StageCounts } from "./health";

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
export interface MemberStatus {
  health: Health;
  reason: HealthReason;
  daysInactive: number | null;
  stages: StageCounts;
  furthest: string | null;
  goal: number;
  sentThisMonth: number;
  expectedByNow: number;
}

export interface UserDetail {
  /** The same health, stages and goal pace the overview shows for this member. */
  status: MemberStatus;
  /** The same numbers the member sees on their own Resumen tab. */
  summary: Summary;
  weeks: WeekActivity[];
  totals: { logins: number; cvUploads: number; reports: number };
  interviews: NameCount[];
  objectives: NameCount[];
  /** The SMART radar for the companion: share of objectives done per area this month (weekly and monthly). */
  areas: AreaProgress[];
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

const DAY_MS = 86_400_000;

/**
 * One member's metrics from their state and activity events. `seen` carries the member's sign-up and
 * latest open-session activity (null when none). `now` replaces the global clock.
 */
export function computeUserDetail(
  state: AppState,
  events: MemberEvent[],
  now: Date,
  seen: { joinedAt: Date; lastSessionAt: Date | null } = { joinedAt: now, lastSessionAt: null },
): UserDetail {
  const today = iso(now);
  const current = mondayOf(today);
  const mondays = Array.from({ length: DETAIL_WEEKS }, (_, i) => addDays(current, -7 * (DETAIL_WEEKS - 1 - i)));
  const eventWeek = events.map((e) => ({ type: e.type, monday: mondayOf(iso(e.createdAt)) }));
  const sent = state.apps.filter(isSent);
  const count = (type: string) => events.filter((e) => e.type === type).length;
  const weekCount = (monday: string, type: string) => eventWeek.filter((e) => e.monday === monday && e.type === type).length;
  const checkedDays = new Set(Object.values(state.checks[today.slice(0, 7)] ?? {}).flat());
  const summary = computeSummary(state, today);
  const times = [seen.lastSessionAt, ...events.map((e) => e.createdAt)].filter((d): d is Date => d !== null).map((d) => d.getTime());
  const daysInactive = times.length ? Math.floor((now.getTime() - Math.max(...times)) / DAY_MS) : null;

  return {
    status: {
      ...healthOf(
        {
          daysInactive,
          goal: summary.goal,
          sentThisMonth: summary.sentThisMonth,
          sentTotal: sent.length,
          daysSinceJoined: Math.floor((now.getTime() - seen.joinedAt.getTime()) / DAY_MS),
        },
        now,
      ),
      daysInactive,
      stages: stageCounts(state.apps),
      furthest: furthestStatus(state.apps),
      goal: summary.goal,
      sentThisMonth: summary.sentThisMonth,
      expectedByNow: Math.round(expectedByNow(summary.goal, now)),
    },
    summary,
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
    areas: areaProgress(
      state.objetivos.filter((o) =>
        o.periodo === "Mensual" ? o.mes === today.slice(0, 7) : (o.semana || "").slice(0, 7) === today.slice(0, 7),
      ),
      VARS.map((v) => v.n),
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
