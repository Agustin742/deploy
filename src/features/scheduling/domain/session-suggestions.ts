import type { Health } from "@/features/admin-metrics/domain/health";
import type { MemberSummary } from "@/features/admin-metrics/domain/overview";

/** A member is due a session this many days after their last one. Assumption: every three weeks. */
export const SESSION_GAP_DAYS = 21;

export interface SessionSuggestion {
  member: MemberSummary;
  /** Whole days since their last session started; null when they never had one. */
  daysSinceSession: number | null;
}

const DAY_MS = 86_400_000;
const URGENCY: Record<Health, number> = { inactive: 0, attention: 1, on_track: 2 };

/**
 * Members the recruiter could offer a session to: no session coming up, and either falling behind,
 * never had a session, or had the last one `SESSION_GAP_DAYS` ago or more.
 * Ordered by health (inactive first), then by the longest time without a session.
 */
export function suggestSessions(
  members: readonly MemberSummary[],
  upcomingMemberIds: ReadonlySet<string>,
  lastSessions: ReadonlyMap<string, Date>,
  now: Date,
): SessionSuggestion[] {
  const suggestions: SessionSuggestion[] = [];
  for (const member of members) {
    if (upcomingMemberIds.has(member.id)) continue;
    const last = lastSessions.get(member.id);
    const daysSinceSession = last ? Math.floor((now.getTime() - last.getTime()) / DAY_MS) : null;
    const due = daysSinceSession === null || daysSinceSession >= SESSION_GAP_DAYS;
    if (due || member.health !== "on_track") suggestions.push({ member, daysSinceSession });
  }
  const gap = (s: SessionSuggestion) => s.daysSinceSession ?? Number.POSITIVE_INFINITY;
  return suggestions.sort((a, b) => URGENCY[a.member.health] - URGENCY[b.member.health] || gap(b) - gap(a));
}
