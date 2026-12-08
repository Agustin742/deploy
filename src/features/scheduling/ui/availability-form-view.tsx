"use client";

import { Button } from "@/shared/ui/primitives";
import { Dialog } from "@/shared/ui/dialog";
import { fieldLabel, input, smallMuted } from "@/shared/ui/styles";
import { SLOT_MINUTES, type Availability, type SlotMinutes, type Weekday } from "../domain/availability";

/** Monday first, as the week reads in Argentina. */
const DAYS: { day: Weekday; label: string }[] = [
  { day: 1, label: "Lunes" },
  { day: 2, label: "Martes" },
  { day: 3, label: "Miércoles" },
  { day: 4, label: "Jueves" },
  { day: 5, label: "Viernes" },
  { day: 6, label: "Sábado" },
  { day: 0, label: "Domingo" },
];


const SHORT_DAY: Record<Weekday, string> = { 0: "dom", 1: "lun", 2: "mar", 3: "mié", 4: "jue", 5: "vie", 6: "sáb" };

const hasAnyHours = (a: Availability) => DAYS.some(({ day }) => a.weekly[day].length > 0);

/** "lun, mar, jue · 45 min" or a nudge when nothing is open yet. */
export function hoursSummary(a: Availability): string {
  const open = DAYS.filter(({ day }) => a.weekly[day].length > 0).map(({ day }) => SHORT_DAY[day]);
  if (!open.length) return "Sin horarios: nadie puede reservar todavía.";
  return `${open.join(", ")} · sesiones de ${a.slotMinutes} min`;
}

/** Every half hour of the day, "00:00" to "23:30"; an end time may also be "24:00". */
const HALF_HOURS = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);

/** The day strip spans 06:00 to 24:00: nobody books a mentoring session before six. */
const STRIP_START = 6 * 60;
const STRIP_END = 24 * 60;
const STRIP_TICKS = ["6", "9", "12", "15", "18", "21", "24"];
const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const stripPct = (m: number) => (Math.min(Math.max(m, STRIP_START), STRIP_END) - STRIP_START) / (STRIP_END - STRIP_START) * 100;

/** A 24-hour time picker in half-hour steps; native time inputs follow the OS clock format instead. */
function TimeSelect({ label, value, end = false, onChange }: { label: string; value: string; end?: boolean; onChange: (value: string) => void }) {
  const base = end ? [...HALF_HOURS.slice(1), "24:00"] : HALF_HOURS;
  const options = base.includes(value) ? base : [value, ...base].sort();
  return (
    <select
      aria-label={label}
      className="h-8 cursor-pointer rounded-md border border-transparent bg-transparent px-1.5 font-semibold tabular-nums text-ink transition-colors duration-150 hover:border-line-strong focus:border-accent focus:outline-none"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {options.map((t) => (
        <option key={t} value={t}>
          {t}
        </option>
      ))}
    </select>
  );
}

/** Where a day's ranges fall between 06:00 and 24:00, so the week reads at a glance. */
function DayStrip({ ranges }: { ranges: Availability["weekly"][Weekday] }) {
  return (
    <div aria-hidden="true" className="relative mt-2 hidden h-1.5 rounded-full bg-[color-mix(in_srgb,var(--ink)_8%,transparent)] sm:block">
      {ranges.map((r, i) => (
        <span
          key={i}
          className="absolute inset-y-0 rounded-full bg-accent"
          style={{ left: `${stripPct(minutes(r.start))}%`, width: `${Math.max(stripPct(minutes(r.end)) - stripPct(minutes(r.start)), 0)}%` }}
        />
      ))}
    </div>
  );
}

const iconButton =
  "grid size-8 shrink-0 place-items-center rounded-md text-muted transition-colors duration-150 hover:bg-[color-mix(in_srgb,var(--bad)_14%,transparent)] hover:text-[var(--bad)] focus-visible:outline-2 focus-visible:outline-accent";

const COMMON_ZONES = [
  "America/Argentina/Buenos_Aires",
  "America/Montevideo",
  "America/Santiago",
  "America/Asuncion",
  "America/La_Paz",
  "America/Sao_Paulo",
  "America/Bogota",
  "America/Lima",
  "America/Guayaquil",
  "America/Caracas",
  "America/Mexico_City",
  "Europe/Madrid",
  "UTC",
];

export interface AvailabilityFormViewProps {
  value: Availability;
  busy: boolean;
  error: string | null;
  saved: boolean;
  onTimezone: (timezone: string) => void;
  onSlotMinutes: (minutes: SlotMinutes) => void;
  onAddRange: (day: Weekday) => void;
  onRemoveRange: (day: Weekday, index: number) => void;
  onChangeRange: (day: Weekday, index: number, field: "start" | "end", value: string) => void;
  onSave: () => void;
  /** The hours as last saved, summed up on the card while the dialog edits `value`. */
  stored: Availability;
  /** Whether the edit dialog is showing. */
  open: boolean;
  onOpen: () => void;
  /** Closes without saving (Cancelar, the close button, Escape or a click outside). */
  onClose: () => void;
}

export function AvailabilityFormView({
  value,
  busy,
  error,
  saved,
  onTimezone,
  onSlotMinutes,
  onAddRange,
  onRemoveRange,
  onChangeRange,
  onSave,
  stored,
  open,
  onOpen,
  onClose,
}: AvailabilityFormViewProps) {
  const zones = COMMON_ZONES.includes(value.timezone) ? COMMON_ZONES : [value.timezone, ...COMMON_ZONES];
  const openDays = DAYS.filter(({ day }) => value.weekly[day].length > 0).length;
  return (
    <section aria-labelledby="availability" className="flex items-center justify-between gap-3 rounded-card border border-line bg-surface px-4 py-3">
      <div className="min-w-0">
        <h2 id="availability" className="m-0 font-display text-base font-bold">
          Tus horarios
        </h2>
        <p className={`${smallMuted} m-0`}>{hoursSummary(stored)}</p>
        {saved ? (
          <p role="status" className="m-0 mt-0.5 text-small text-[var(--ok)]">
            Horarios guardados.
          </p>
        ) : null}
      </div>
      <Button variant={hasAnyHours(stored) ? "secondary" : "primary"} size="sm" onClick={onOpen}>
        {hasAnyHours(stored) ? "Editar" : "Cargar horarios"}
      </Button>

      <Dialog open={open} labelledBy="availability-dialog" onClose={onClose}>
        <form
          className="flex max-h-[min(46rem,calc(100dvh-2rem))] flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy) onSave();
          }}
        >
          <header className="flex items-start justify-between gap-4 px-5 pb-4 pt-5">
            <div>
              <h2 id="availability-dialog" className="m-0 font-display text-xl font-bold">
                Tus horarios
              </h2>
              <p className={`${smallMuted} m-0 mt-1`}>Tus miembros reservan dentro de estos horarios, hasta 14 días adelante.</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="grid size-9 shrink-0 place-items-center rounded-control text-muted transition-colors duration-150 hover:bg-[color-mix(in_srgb,var(--ink)_8%,transparent)] hover:text-ink"
            >
              <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="grid gap-4 border-y border-line bg-[color-mix(in_srgb,var(--ink)_4%,transparent)] px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto]">
              <label className={fieldLabel}>
                Zona horaria
                <select data-autofocus className={input} value={value.timezone} onChange={(e) => onTimezone(e.target.value)}>
                  {zones.map((zone) => (
                    <option key={zone} value={zone}>
                      {zone.replaceAll("_", " ")}
                    </option>
                  ))}
                </select>
              </label>
              <fieldset className="m-0 flex min-w-0 flex-col justify-end gap-1 border-0 p-0">
                <legend className="mb-1 p-0 text-small font-medium text-muted">Duración de cada sesión</legend>
                <div role="radiogroup" aria-label="Duración de cada sesión" className="inline-flex rounded-control border border-line-strong bg-surface p-0.5">
                  {SLOT_MINUTES.map((m) => {
                    const on = value.slotMinutes === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => onSlotMinutes(m)}
                        className={`h-9 flex-1 rounded-[0.4rem] px-3.5 text-small font-semibold tabular-nums transition-colors duration-150 ${
                          on ? "bg-accent text-accent-ink" : "text-muted hover:text-ink"
                        }`}
                      >
                        {m} min
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </div>

            <div className="px-5 pb-2 pt-4">
              <div className="mb-1 flex items-baseline justify-between gap-3">
                <h3 className="m-0 font-display text-base font-bold">Días y horarios</h3>
                <span className="text-caption text-muted">
                  {openDays === 0 ? "Ningún día abierto" : `${openDays} ${openDays === 1 ? "día abierto" : "días abiertos"}`}
                </span>
              </div>
              <div aria-hidden="true" className="hidden grid-cols-[7rem_1fr] gap-x-4 sm:grid">
                <span />
                <span className="flex justify-between text-[0.6875rem] tabular-nums text-muted">
                  {STRIP_TICKS.map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </span>
              </div>

              <ul className="m-0 list-none p-0">
                {DAYS.map(({ day, label }) => {
                  const ranges = value.weekly[day];
                  const active = ranges.length > 0;
                  return (
                    <li key={day} className="grid gap-x-4 gap-y-2 border-b border-line py-3 last:border-b-0 sm:grid-cols-[7rem_1fr]">
                      <span className={`flex items-center gap-2 self-start sm:h-11 text-small ${active ? "font-bold text-ink" : "text-muted"}`}>
                        <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${active ? "bg-accent" : "border border-line-strong"}`} />
                        {label}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          {active ? null : <span className="text-small text-muted">No atendés</span>}
                          {ranges.map((range, i) => (
                            <span
                              key={i}
                              className="inline-flex items-center gap-0.5 rounded-control border border-[color-mix(in_srgb,var(--accent)_35%,transparent)] bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] py-0.5 pl-1.5 pr-0.5 text-small"
                            >
                              <TimeSelect label={`${label}, desde ${i + 1}`} value={range.start} onChange={(v) => onChangeRange(day, i, "start", v)} />
                              <span aria-hidden="true" className="text-muted">
                                –
                              </span>
                              <TimeSelect label={`${label}, hasta ${i + 1}`} value={range.end} end onChange={(v) => onChangeRange(day, i, "end", v)} />
                              <button type="button" className={iconButton} aria-label={`Quitar horario ${i + 1} del ${label.toLowerCase()}`} onClick={() => onRemoveRange(day, i)}>
                                <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
                                  <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
                                </svg>
                              </button>
                            </span>
                          ))}
                          <button
                            type="button"
                            aria-label={`Agregar horario el ${label.toLowerCase()}`}
                            onClick={() => onAddRange(day)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-control px-2.5 text-small font-semibold text-accent transition-colors duration-150 hover:bg-[color-mix(in_srgb,var(--accent)_12%,transparent)]"
                          >
                            <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                              <path d="M8 3.5v9M3.5 8h9" />
                            </svg>
                            {active ? "Otro horario" : "Agregar horario"}
                          </button>
                        </div>
                        {active ? <DayStrip ranges={ranges} /> : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-line bg-[color-mix(in_srgb,var(--ink)_4%,transparent)] px-5 py-3">
            {error ? (
              <p role="alert" className="m-0 mr-auto min-w-0 text-small text-[var(--bad)]">
                {error}
              </p>
            ) : null}
            <Button variant="ghost" disabled={busy} onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary" busy={busy}>
              Guardar horarios
            </Button>
          </footer>
        </form>
      </Dialog>
    </section>
  );
}
