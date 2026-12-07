import {
  ECOLOR,
  EN_PROCESO,
  ESTADOS,
  SIN_RESPUESTA,
  type ColorToken,
} from "@/features/applications/domain/applications";
import { lastRed, postsWeek, sentApps } from "@/features/plan/domain/metrics";
import type { AppState } from "@/features/state/domain/types";
import { mondayOf, MESES, pad } from "@/shared/lib/dates";

export interface StateCount {
  estado: string;
  count: number;
  tone: ColorToken;
  /** Share of all applications, 0-100. */
  pct: number;
}

export interface SourceCount {
  name: string;
  count: number;
  /** Relative to the most frequent source, 0-100. */
  pct: number;
}

export interface Summary {
  monthLabel: string;
  year: string;
  totalApps: number;
  sentThisMonth: number;
  /** Monthly goal, 0 when not set. */
  goal: number;
  goalPct: number;
  /** Connections of the latest network record, null while there is none. */
  latestConnections: string | null;
  inProgress: number;
  /** Percentage of sent applications that got an answer, null while nothing was sent. */
  responseRate: number | null;
  /** Average match of the analysed applications, null while there are none. */
  avgMatch: number | null;
  week: { posts: number; sent: number; network: number };
  platformsToday: { done: number; total: number; pct: number };
  monthly: { counts: number[]; max: number; currentIndex: number };
  states: StateCount[];
  sources: SourceCount[];
}

/** Everything the Resumen tab shows, derived from the state. `today` replaces the global clock. */
export function computeSummary(state: AppState, today: string): Summary {
  const apps = state.apps;
  const sent = sentApps(state);
  const monthKey = today.slice(0, 7);
  const year = today.slice(0, 4);
  const monday = mondayOf(today);
  const monthIndex = +today.slice(5, 7) - 1;

  const sentThisMonth = sent.filter((a) => a.fecha.slice(0, 7) === monthKey).length;
  const analysed = apps.filter((a) => a.match && a.match.pct != null);
  const goal = state.goal > 0 ? state.goal : 0;

  const counts = Array.from({ length: 12 }, (_, i) =>
    sent.filter((a) => a.fecha.startsWith(`${year}-${pad(i + 1)}`)).length,
  );

  const checks = state.checks[monthKey] || {};
  const day = +today.slice(8);
  const platformsDone = state.platforms.filter((p) => (checks[p.id] || []).includes(day)).length;
  const lastConnections = lastRed(state)?.conexiones;

  return {
    monthLabel: MESES[monthIndex],
    year,
    totalApps: apps.length,
    sentThisMonth,
    goal,
    goalPct: goal ? Math.min(100, Math.round((sentThisMonth / goal) * 100)) : 0,
    latestConnections: lastConnections !== undefined && lastConnections !== "" ? lastConnections : null,
    inProgress: apps.filter((a) => EN_PROCESO.includes(a.estado)).length,
    responseRate: responseRate(sent),
    avgMatch: analysed.length
      ? Math.round(analysed.reduce((s, a) => s + (a.match as { pct: number }).pct, 0) / analysed.length)
      : null,
    week: {
      posts: postsWeek(state, monday),
      sent: sent.filter((a) => a.fecha >= monday).length,
      network: state.red.filter((r) => r.fecha >= monday).length,
    },
    platformsToday: {
      done: platformsDone,
      total: state.platforms.length,
      pct: state.platforms.length ? (platformsDone / state.platforms.length) * 100 : 0,
    },
    monthly: { counts, max: Math.max(1, ...counts), currentIndex: monthIndex },
    states: stateCounts(apps),
    sources: sourceCounts(sent),
  };
}

/** Percentage of sent applications that got an answer, null while nothing was sent. */
export function responseRate(sent: ReadonlyArray<{ estado: string }>): number | null {
  if (!sent.length) return null;
  const answered = sent.filter((a) => !SIN_RESPUESTA.includes(a.estado)).length;
  return Math.round((answered / sent.length) * 100);
}

/** Applications per status, in the fixed status order, with each one's share of all applications. */
export function stateCounts(apps: ReadonlyArray<{ estado: string }>): StateCount[] {
  return ESTADOS.map((estado) => {
    const count = apps.filter((a) => a.estado === estado).length;
    return { estado, count, tone: ECOLOR[estado], pct: (count / Math.max(1, apps.length)) * 100 };
  });
}

/** The 8 most frequent sources of sent applications ("Sin fuente" when empty), relative to the top one. */
export function sourceCounts(sent: ReadonlyArray<{ fuente: string }>): SourceCount[] {
  const totals: Record<string, number> = {};
  sent.forEach((a) => {
    const name = a.fuente || "Sin fuente";
    totals[name] = (totals[name] || 0) + 1;
  });
  const top = Object.entries(totals)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);
  const topCount = Math.max(1, ...top.map((x) => x[1]));
  return top.map(([name, count]) => ({ name, count, pct: (count / topCount) * 100 }));
}

export { chartScale } from "@/shared/lib/chart-scale";
