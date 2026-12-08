/** Date and time labels in Spanish. Without `timeZone`, the browser's zone (client-rendered views only). */

const cache = new Map<string, Intl.DateTimeFormat>();

function fmt(key: string, options: Intl.DateTimeFormatOptions, timeZone?: string): Intl.DateTimeFormat {
  const id = `${key}|${timeZone ?? ""}`;
  let f = cache.get(id);
  if (!f) {
    f = new Intl.DateTimeFormat("es-AR", { ...options, timeZone, hourCycle: "h23" });
    cache.set(id, f);
  }
  return f;
}

/** "10:00" */
export const timeLabel = (iso: string, timeZone?: string) =>
  fmt("time", { hour: "2-digit", minute: "2-digit" }, timeZone).format(new Date(iso));

/** "miércoles, 9 de diciembre" */
export const dayHeading = (iso: string, timeZone?: string) =>
  fmt("day", { weekday: "long", day: "numeric", month: "long" }, timeZone).format(new Date(iso));

/** "mié 9 dic · 10:00" */
export const shortWhen = (iso: string, timeZone?: string) =>
  `${fmt("short", { weekday: "short", day: "numeric", month: "short" }, timeZone).format(new Date(iso)).replace(".", "").replace(",", "")} · ${timeLabel(iso, timeZone)}`;

/** "miércoles, 9 de diciembre, 10:00" */
export const longWhen = (iso: string, timeZone?: string) => `${dayHeading(iso, timeZone)}, ${timeLabel(iso, timeZone)}`;

/** Stable key of the calendar day an instant falls on in the zone ("2026-12-09"). */
export const dayKey = (iso: string, timeZone?: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));

/** The browser's IANA time zone. */
export const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** "America/Argentina/Buenos_Aires" -> "Argentina/Buenos Aires" */
export const zoneLabel = (zone: string) => zone.replace(/^[^/]+\//, "").replaceAll("_", " ");
