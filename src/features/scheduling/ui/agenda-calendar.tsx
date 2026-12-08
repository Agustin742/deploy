import Link from "next/link";
import { memberPath } from "@/features/admin-metrics/ui/admin-tabs";
import type { StaffSession } from "../application/booking-types";
import type { Availability, TimeRange } from "../domain/availability";
import { zonedDayKey, type CalendarDay } from "../domain/calendar-days";
import { timeLabel } from "./format";

const WEEKDAYS = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"];
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** "10:00" -> "10", "10:30" -> "10:30": hour ranges read faster without empty minutes. */
const hour = (hhmm: string) => (hhmm.endsWith(":00") ? String(Number(hhmm.slice(0, 2))) : hhmm.replace(/^0/, ""));
const rangesLabel = (ranges: TimeRange[]) => ranges.map((r) => `${hour(r.start)}–${hour(r.end)}`).join(" · ");

function rangeTitle(weeks: CalendarDay[][]): string {
  const first = weeks[0]?.[0];
  const last = weeks.at(-1)?.at(-1);
  if (!first || !last) return "";
  const from = first.month === last.month ? `${first.day}` : `${first.day} ${MONTHS[first.month - 1]}`;
  return `${from} – ${last.day} ${MONTHS[last.month - 1]}`;
}

export interface AgendaCalendarProps {
  weeks: CalendarDay[][];
  sessions: StaffSession[];
  weekly: Availability["weekly"];
  timeZone: string;
  /** Owners see everyone's sessions, so each one names its recruiter. */
  showRecruiter: boolean;
}

function SessionChip({ session, timeZone, showRecruiter }: { session: StaffSession; timeZone: string; showRecruiter: boolean }) {
  const name = session.member.name || session.member.email;
  const recruiter = session.recruiter.name || session.recruiter.email;
  const time = timeLabel(session.startAt, timeZone);
  return (
    <li>
      <Link
        href={memberPath(session.member.id)}
        title={`${time} · ${name}${showRecruiter ? ` con ${recruiter}` : ""}`}
        className="flex min-w-0 items-baseline gap-1 rounded-md bg-[color-mix(in_srgb,var(--accent)_14%,transparent)] px-1.5 py-0.5 text-caption text-ink transition-colors duration-150 hover:bg-[color-mix(in_srgb,var(--accent)_24%,transparent)]"
      >
        <span className="font-semibold tabular-nums">{time}</span>
        <span className="hidden min-w-0 truncate sm:inline">{name.split(/[\s@]/)[0]}</span>
      </Link>
    </li>
  );
}

/**
 * The weeks members can book in, as a month-style grid: each day shows the hours open for booking
 * and the sessions already taken, so "when am I needed, and by whom" reads at a glance.
 * Rendered on the server in the recruiter's zone, so it never depends on the viewer's clock.
 */
export function AgendaCalendar({ weeks, sessions, weekly, timeZone, showRecruiter }: AgendaCalendarProps) {
  const byDay = new Map<string, StaffSession[]>();
  for (const session of sessions) {
    const key = zonedDayKey(new Date(session.startAt), timeZone);
    byDay.set(key, [...(byDay.get(key) ?? []), session]);
  }

  return (
    <section aria-labelledby="agenda-calendar" className="rounded-card border border-line bg-surface p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="agenda-calendar" className="m-0 font-display text-base font-bold">
          {rangeTitle(weeks)}
        </h2>
        <p className="m-0 flex items-center gap-3 text-caption text-muted">
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2.5 rounded-sm bg-[color-mix(in_srgb,var(--accent)_40%,transparent)]" />
            Sesión
          </span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2.5 rounded-sm border border-dashed border-line-strong" />
            Horario abierto
          </span>
        </p>
      </div>

      <div role="grid" aria-labelledby="agenda-calendar" className="overflow-hidden rounded-lg border border-line">
        <div role="row" className="grid grid-cols-7 border-b border-line bg-[color-mix(in_srgb,var(--ink)_3%,transparent)]">
          {WEEKDAYS.map((d) => (
            <span key={d} role="columnheader" className="px-1.5 py-1 text-caption font-semibold text-muted sm:px-2">
              {d}
            </span>
          ))}
        </div>
        {weeks.map((week) => (
          <div key={week[0].key} role="row" className="grid grid-cols-7 border-b border-line last:border-b-0">
            {week.map((day, i) => {
              const daySessions = byDay.get(day.key) ?? [];
              const open = day.inWindow ? weekly[day.weekday] : [];
              const dim = day.isPast || !day.inWindow;
              return (
                <div
                  key={day.key}
                  role="gridcell"
                  aria-label={`${day.day} ${MONTHS[day.month - 1]}${daySessions.length ? `, ${daySessions.length} ${daySessions.length === 1 ? "sesión" : "sesiones"}` : ""}`}
                  aria-current={day.isToday ? "date" : undefined}
                  className={`flex min-h-[4.5rem] min-w-0 flex-col gap-1 p-1 sm:min-h-[6.25rem] sm:p-1.5 ${i < 6 ? "border-r border-line" : ""} ${dim ? "bg-[color-mix(in_srgb,var(--ink)_2.5%,transparent)]" : ""}`}
                >
                  <span className="flex items-baseline gap-1">
                    <span
                      className={`grid h-6 min-w-6 place-items-center rounded-full px-1 text-small tabular-nums ${
                        day.isToday ? "bg-accent font-bold text-accent-ink" : dim ? "text-muted" : "font-semibold"
                      }`}
                    >
                      {day.day}
                    </span>
                    {day.day === 1 || (i === 0 && week === weeks[0]) ? <span className="text-caption text-muted">{MONTHS[day.month - 1]}</span> : null}
                  </span>
                  {open.length ? (
                    <span className="hidden truncate rounded-md border border-dashed border-line-strong px-1.5 py-px text-caption tabular-nums text-muted sm:block">
                      {rangesLabel(open)}
                    </span>
                  ) : null}
                  {daySessions.length ? (
                    <ul className="m-0 flex list-none flex-col gap-1 p-0">
                      {daySessions.map((s) => (
                        <SessionChip key={s.id} session={s} timeZone={timeZone} showRecruiter={showRecruiter} />
                      ))}
                    </ul>
                  ) : null}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}
