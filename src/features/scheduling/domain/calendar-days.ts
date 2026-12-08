import type { Weekday } from "./availability";
import { BOOKING_WINDOW_DAYS } from "./slots";

/** One cell of the Agenda calendar, a calendar day in the recruiter's time zone. */
export interface CalendarDay {
  /** "YYYY-MM-DD" in the recruiter's zone; sessions are matched to cells by it. */
  key: string;
  day: number;
  month: number;
  weekday: Weekday;
  isToday: boolean;
  isPast: boolean;
  /** Members can book this day (today through today + the booking window). */
  inWindow: boolean;
}

const DAY_MS = 86_400_000;
const formatters = new Map<string, Intl.DateTimeFormat>();

function dayFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/** The calendar day ("YYYY-MM-DD") an instant falls on in `timeZone`. */
export function zonedDayKey(date: Date, timeZone: string): string {
  const parts = dayFormatter(timeZone).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

const keyOf = (utcNoon: Date) => utcNoon.toISOString().slice(0, 10);

/**
 * Monday-first weeks from this week's Monday through the week holding the last bookable day,
 * all in the recruiter's zone. Days are walked on UTC noons so DST never skips or repeats one.
 */
export function calendarWeeks(now: Date, timeZone: string, windowDays: number = BOOKING_WINDOW_DAYS): CalendarDay[][] {
  const todayKey = zonedDayKey(now, timeZone);
  const [y, m, d] = todayKey.split("-").map(Number);
  const today = new Date(Date.UTC(y, m - 1, d, 12));
  const sinceMonday = (today.getUTCDay() + 6) % 7;
  const lastKey = keyOf(new Date(today.getTime() + windowDays * DAY_MS));
  const total = Math.ceil((sinceMonday + windowDays + 1) / 7) * 7;

  const days: CalendarDay[] = [];
  for (let i = 0; i < total; i++) {
    const date = new Date(today.getTime() + (i - sinceMonday) * DAY_MS);
    const key = keyOf(date);
    days.push({
      key,
      day: date.getUTCDate(),
      month: date.getUTCMonth() + 1,
      weekday: date.getUTCDay() as Weekday,
      isToday: key === todayKey,
      isPast: key < todayKey,
      inWindow: key >= todayKey && key <= lastKey,
    });
  }
  return Array.from({ length: total / 7 }, (_, w) => days.slice(w * 7, w * 7 + 7));
}
