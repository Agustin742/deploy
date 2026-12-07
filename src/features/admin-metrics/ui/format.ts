/** "Hoy", "Ayer", "Hace N días", or "Nunca volvió" for a member with no activity after signing up. */
export function lastSeenLabel(daysInactive: number | null): string {
  if (daysInactive === null) return "Nunca volvió";
  if (daysInactive === 0) return "Hoy";
  if (daysInactive === 1) return "Ayer";
  return `Hace ${daysInactive} días`;
}

/** A percentage or an em dash when there is nothing to measure yet. */
export const pctLabel = (pct: number | null): string => (pct === null ? "—" : `${pct}%`);

/** DD/MM/AA of an ISO timestamp or date. */
export function dateLabel(isoValue: string): string {
  const [y, m, d] = isoValue.slice(0, 10).split("-");
  return `${d}/${m}/${y.slice(2)}`;
}
