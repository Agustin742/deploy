import { parseMinutes, type Availability, type Weekday } from "./availability";

/** How many days ahead (inclusive of today) a member can book. */
export const BOOKING_WINDOW_DAYS = 14;
/** Minimum notice before a slot can be booked. */
export const MIN_NOTICE_HOURS = 12;

/** A half-open time interval [start, end). */
export interface Interval {
  start: Date;
  end: Date;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    });
    formatters.set(timeZone, f);
  }
  return f;
}

/** Wall-clock fields of an instant in a zone. */
function zonedParts(instant: number, timeZone: string) {
  const p: Record<string, number> = {};
  for (const part of formatter(timeZone).formatToParts(new Date(instant))) {
    if (part.type !== "literal") p[part.type] = Number(part.value);
  }
  return p as { year: number; month: number; day: number; hour: number; minute: number; second: number };
}

/** Offset (ms) of the zone from UTC at an instant: local wall clock minus UTC. */
function offsetAt(instant: number, timeZone: string): number {
  const p = zonedParts(instant, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(instant / 1000) * 1000;
}

/**
 * Converts a wall-clock time in an IANA zone to a UTC instant (month is 1-12).
 * A time that does not exist (spring-forward gap) returns null; an ambiguous time
 * (fall-back overlap) resolves to its first occurrence.
 */
export function zonedTimeToUtc(
  y: number,
  m: number,
  d: number,
  hh: number,
  mm: number,
  timeZone: string,
): Date | null {
  const wall = Date.UTC(y, m - 1, d, hh, mm);
  const HALF_DAY = 12 * 3600 * 1000;
  const offsets = new Set([offsetAt(wall - HALF_DAY, timeZone), offsetAt(wall + HALF_DAY, timeZone)]);
  const valid: number[] = [];
  for (const o of offsets) {
    const utc = wall - o;
    if (offsetAt(utc, timeZone) === o) valid.push(utc);
  }
  if (valid.length === 0) return null;
  return new Date(Math.min(...valid));
}

/**
 * Free bookable slots: weekly hours (in the recruiter's zone) from today through
 * `windowDays` days ahead, minus busy intervals and anything starting before the minimum
 * notice. Sorted by start, no duplicates.
 */
export function freeSlots(
  availability: Availability,
  busy: Interval[],
  now: Date,
  opts: { windowDays?: number; minNoticeHours?: number } = {},
): Interval[] {
  const windowDays = opts.windowDays ?? BOOKING_WINDOW_DAYS;
  const cutoff = now.getTime() + (opts.minNoticeHours ?? MIN_NOTICE_HOURS) * 3600 * 1000;
  const { timezone, slotMinutes } = availability;
  const today = zonedParts(now.getTime(), timezone);
  const byStart = new Map<number, Interval>();

  for (let i = 0; i <= windowDays; i++) {
    // Calendar arithmetic on the local date; UTC fields are used purely as a date counter.
    const day = new Date(Date.UTC(today.year, today.month - 1, today.day + i));
    const y = day.getUTCFullYear();
    const m = day.getUTCMonth() + 1;
    const d = day.getUTCDate();
    const ranges = availability.weekly[day.getUTCDay() as Weekday] ?? [];
    for (const range of ranges) {
      const start = parseMinutes(range.start);
      const end = parseMinutes(range.end);
      if (start === null || end === null) continue;
      for (let t = start; t + slotMinutes <= end; t += slotMinutes) {
        const s = zonedTimeToUtc(y, m, d, Math.floor(t / 60), t % 60, timezone);
        if (!s || s.getTime() < cutoff) continue;
        const e = new Date(s.getTime() + slotMinutes * 60 * 1000);
        if (busy.some((b) => s < b.end && b.start < e)) continue;
        byStart.set(s.getTime(), { start: s, end: e });
      }
    }
  }
  return [...byStart.values()].sort((a, b) => a.start.getTime() - b.start.getTime());
}

/**
 * The slot starting exactly at `start` when {@link freeSlots} would offer it, else null.
 * Used to re-check a booking server-side.
 */
export function isSlotOffered(
  availability: Availability,
  busy: Interval[],
  now: Date,
  start: Date,
): Interval | null {
  return freeSlots(availability, busy, now).find((s) => s.start.getTime() === start.getTime()) ?? null;
}
