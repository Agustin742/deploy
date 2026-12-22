import type { Reminder } from "./rules";

/** What the member's last reminder email held, and whether they asked for no more. */
export interface LastDigest {
  /** Day it went out (YYYY-MM-DD); '' when none went out yet. */
  sentOn: string;
  /** `digestKey` of every question it asked. */
  keys: string[];
  unsubscribed: boolean;
}

export type DigestPlan = { send: false } | { send: true; keys: string[] };

/** Identifies one question across days: the same kind about the same application (and interview). */
export const digestKey = (r: Reminder): string => `${r.kind}:${r.appId}:${r.interviewId ?? ""}`;

/**
 * Whether today's email goes out: only with pending questions, tasks or hands offered on the board, at most one a day, never after an
 * unsubscribe, and only when at least one key was not in the last email (the same list every day would only
 * teach the member to ignore it). The email then lists everything pending. Each task brings its own keys
 * (see `taskAlerts`), so a new task or a new stall is news once.
 */
export function planDigest({
  reminders,
  tasks = [],
  hands = [],
  last,
  today,
}: {
  reminders: readonly Reminder[];
  tasks?: readonly { keys: readonly string[] }[];
  hands?: readonly { key: string }[];
  last: LastDigest | null;
  today: string;
}): DigestPlan {
  if ((!reminders.length && !tasks.length && !hands.length) || last?.unsubscribed || last?.sentOn === today) return { send: false };
  const keys = [...reminders.map(digestKey), ...tasks.flatMap((t) => t.keys), ...hands.map((h) => h.key)];
  const seen = new Set(last?.keys ?? []);
  return keys.some((k) => !seen.has(k)) ? { send: true, keys } : { send: false };
}

/** The calendar day (YYYY-MM-DD) in a time zone, whatever zone the server runs in. */
export function todayIn(timeZone: string, now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
