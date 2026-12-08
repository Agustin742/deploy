/** Day of the week, 0 = Sunday (same as `Date#getDay`). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** A time-of-day range in the recruiter's zone, "HH:MM" 24h (end may be "24:00"). */
export interface TimeRange {
  start: string;
  end: string;
}

/** Allowed session lengths in minutes. */
export const SLOT_MINUTES = [30, 45, 60] as const;
export type SlotMinutes = (typeof SLOT_MINUTES)[number];

/** A recruiter's weekly availability. Wall-clock ranges are interpreted in `timezone`. */
export interface Availability {
  timezone: string;
  slotMinutes: SlotMinutes;
  weekly: Record<Weekday, TimeRange[]>;
}

/** Time zone used when a recruiter has not chosen one. */
export const DEFAULT_TIMEZONE = "America/Argentina/Buenos_Aires";

/** Error codes returned by {@link validateAvailability}. */
export type AvailabilityError =
  | "invalid_timezone"
  | "invalid_slot"
  | "invalid_range"
  | "overlapping_ranges";

const WEEKDAYS: Weekday[] = [0, 1, 2, 3, 4, 5, 6];
const MAX_RANGES_PER_DAY = 6;
const TIME_RE = /^(\d{2}):(\d{2})$/;

/** Availability with no hours, 45-minute sessions and the default time zone. */
export function emptyAvailability(): Availability {
  return {
    timezone: DEFAULT_TIMEZONE,
    slotMinutes: 45,
    weekly: { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] },
  };
}

/** Whether the week has at least one range. */
export function hasHours(a: Availability): boolean {
  return WEEKDAYS.some((d) => a.weekly[d].length > 0);
}

/** Minutes since midnight for "HH:MM" (up to 24:00), or null when malformed. */
export function parseMinutes(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const m = TIME_RE.exec(value);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (min > 59 || h > 24 || (h === 24 && min !== 0)) return null;
  return h * 60 + min;
}

function isValidTimeZone(tz: unknown): tz is string {
  if (typeof tz !== "string" || tz.length === 0) return false;
  try {
    new Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/**
 * Validates untrusted availability (server action input or a JSON column) and returns a
 * normalized copy with ranges sorted, or an error code.
 */
export function validateAvailability(input: unknown): Availability | AvailabilityError {
  if (typeof input !== "object" || input === null) return "invalid_range";
  const raw = input as Record<string, unknown>;
  if (!isValidTimeZone(raw.timezone)) return "invalid_timezone";
  if (!SLOT_MINUTES.includes(raw.slotMinutes as SlotMinutes)) return "invalid_slot";
  const weekly = raw.weekly;
  if (typeof weekly !== "object" || weekly === null) return "invalid_range";

  const out = emptyAvailability();
  out.timezone = raw.timezone;
  out.slotMinutes = raw.slotMinutes as SlotMinutes;

  for (const day of WEEKDAYS) {
    const ranges = (weekly as Record<string, unknown>)[day];
    if (!Array.isArray(ranges) || ranges.length > MAX_RANGES_PER_DAY) return "invalid_range";
    const parsed: { start: string; end: string; s: number; e: number }[] = [];
    for (const r of ranges) {
      if (typeof r !== "object" || r === null) return "invalid_range";
      const { start, end } = r as Record<string, unknown>;
      const s = parseMinutes(start);
      const e = parseMinutes(end);
      if (s === null || e === null || s >= 24 * 60 || s >= e) return "invalid_range";
      parsed.push({ start: start as string, end: end as string, s, e });
    }
    parsed.sort((a, b) => a.s - b.s);
    for (let i = 1; i < parsed.length; i++) {
      if (parsed[i].s < parsed[i - 1].e) return "overlapping_ranges";
    }
    out.weekly[day] = parsed.map(({ start, end }) => ({ start, end }));
  }
  return out;
}
