import { isSent } from "@/features/plan/domain/metrics";
import { responseRate, sourceCounts, stateCounts, type SourceCount, type StateCount } from "@/features/summary/domain/summary";
import { addDays, iso, mondayOf } from "@/shared/lib/dates";
import { expectedByNow, furthestStatus, healthOf, stageCounts, type Health, type HealthReason, type StageCounts } from "./health";

const DAY_MS = 86_400_000;

/** Weeks in the program's weekly chart, the current one last. */
export const OVERVIEW_WEEKS = 8;

/** A signed-up user the owner follows (owners themselves are left out by the caller). */
export interface MemberRow {
  id: string;
  name: string;
  email: string;
  joinedAt: Date;
  /** Latest activity of a still-open session; sign-out deletes the row, so events fill the gap. */
  lastSessionAt: Date | null;
  /** Monthly goal of sent applications, 0 when not set. */
  goal: number;
  /** Admin who follows the member; null or absent means the owner's pool. */
  mentorEmail?: string | null;
}

/** Only the category-like columns of an application: never its job description, notes or report. */
export interface AppRow {
  userId: string;
  fecha: string;
  fuente: string;
  estado: string;
}

export interface EventRow {
  userId: string;
  type: string;
  createdAt: Date;
}

export interface OverviewInput {
  members: MemberRow[];
  /** Allowed emails that never signed up. */
  invitedPending: number;
  apps: AppRow[];
  events: EventRow[];
}

export interface MemberSummary {
  id: string;
  name: string;
  email: string;
  mentorEmail: string | null;
  joinedAt: string;
  /** ISO timestamp, null when the member never came back after signing up. */
  lastSeenAt: string | null;
  daysInactive: number | null;
  apps: number;
  sentThisMonth: number;
  goal: number;
  /** Progress towards the monthly goal, 0-100, null without a goal. */
  goalPct: number | null;
  responseRate: number | null;
  /** Applications that should be sent by today to reach the goal at an even pace, rounded; 0 without a goal. */
  expectedByNow: number;
  logins: number;
  cvUploads: number;
  reports: number;
  health: Health;
  reason: HealthReason;
  stages: StageCounts;
  /** Most advanced status reached by any application, null before the first one is sent. */
  furthest: string | null;
}

export interface Overview {
  totals: {
    members: number;
    invitedPending: number;
    active7: number;
    active30: number;
    logins30: number;
    cvUploads30: number;
    reports30: number;
    apps: number;
    sentThisMonth: number;
  };
  health: Record<Health, number>;
  stages: StageCounts;
  /** Sent applications of all members per week, oldest first. */
  weeks: Array<{ monday: string; sent: number }>;
  sources: SourceCount[];
  states: StateCount[];
  /** Members needing attention first, then inactive, then on track; longest away first within each. */
  members: MemberSummary[];
}

/** Sort key: a member who never came back ranks above any number of inactive days. */
const inactivity = (m: MemberSummary) => m.daysInactive ?? Number.MAX_SAFE_INTEGER;

/** Who the owner should look at first: members she can still recover, then the inactive, then those on track. */
const HEALTH_ORDER: Record<Health, number> = { attention: 0, inactive: 1, on_track: 2 };

const countType = (events: EventRow[], type: string) => events.filter((e) => e.type === type).length;

/** Program-wide numbers and one row per member, for the owner's Métricas tab. `now` replaces the global clock. */
export function computeOverview({ members, invitedPending, apps, events }: OverviewInput, now: Date): Overview {
  const ids = new Set(members.map((m) => m.id));
  const memberApps = apps.filter((a) => ids.has(a.userId));
  const memberEvents = events.filter((e) => ids.has(e.userId));
  const monthKey = iso(now).slice(0, 7);
  const sentThisMonth = (list: AppRow[]) => list.filter((a) => isSent(a) && a.fecha.slice(0, 7) === monthKey).length;
  const since = (days: number) => now.getTime() - days * DAY_MS;
  const recent = memberEvents.filter((e) => e.createdAt.getTime() >= since(30));

  const rows = members.map((m): MemberSummary => {
    const own = memberApps.filter((a) => a.userId === m.id);
    const ownEvents = memberEvents.filter((e) => e.userId === m.id);
    const times = [m.lastSessionAt, ...ownEvents.map((e) => e.createdAt)].filter((d): d is Date => d !== null).map((d) => d.getTime());
    const lastSeen = times.length ? Math.max(...times) : null;
    const sentMonth = sentThisMonth(own);
    const daysInactive = lastSeen === null ? null : Math.floor((now.getTime() - lastSeen) / DAY_MS);
    return {
      id: m.id,
      name: m.name,
      email: m.email,
      mentorEmail: m.mentorEmail ?? null,
      joinedAt: m.joinedAt.toISOString(),
      lastSeenAt: lastSeen === null ? null : new Date(lastSeen).toISOString(),
      daysInactive,
      apps: own.length,
      sentThisMonth: sentMonth,
      goal: m.goal,
      goalPct: m.goal > 0 ? Math.min(100, Math.round((sentMonth / m.goal) * 100)) : null,
      responseRate: responseRate(own.filter(isSent)),
      logins: countType(ownEvents, "login"),
      cvUploads: countType(ownEvents, "cv_upload"),
      reports: countType(ownEvents, "report_saved"),
      expectedByNow: Math.round(expectedByNow(m.goal, now)),
      ...healthOf(
        {
          daysInactive,
          goal: m.goal,
          sentThisMonth: sentMonth,
          sentTotal: own.filter(isSent).length,
          daysSinceJoined: Math.floor((now.getTime() - m.joinedAt.getTime()) / DAY_MS),
        },
        now,
      ),
      stages: stageCounts(own),
      furthest: furthestStatus(own),
    };
  });

  const activeWithin = (days: number) =>
    rows.filter((r) => r.lastSeenAt !== null && new Date(r.lastSeenAt).getTime() >= since(days)).length;

  const current = mondayOf(iso(now));
  const sent = memberApps.filter(isSent);
  const mondays = Array.from({ length: OVERVIEW_WEEKS }, (_, i) => addDays(current, -7 * (OVERVIEW_WEEKS - 1 - i)));

  return {
    totals: {
      members: members.length,
      invitedPending,
      active7: activeWithin(7),
      active30: activeWithin(30),
      logins30: countType(recent, "login"),
      cvUploads30: countType(recent, "cv_upload"),
      reports30: countType(recent, "report_saved"),
      apps: memberApps.length,
      sentThisMonth: sentThisMonth(memberApps),
    },
    health: {
      on_track: rows.filter((r) => r.health === "on_track").length,
      attention: rows.filter((r) => r.health === "attention").length,
      inactive: rows.filter((r) => r.health === "inactive").length,
    },
    stages: stageCounts(memberApps),
    weeks: mondays.map((monday) => ({ monday, sent: sent.filter((a) => a.fecha && mondayOf(a.fecha) === monday).length })),
    sources: sourceCounts(sent),
    states: stateCounts(memberApps),
    members: rows.sort((a, b) => HEALTH_ORDER[a.health] - HEALTH_ORDER[b.health] || inactivity(b) - inactivity(a)),
  };
}
