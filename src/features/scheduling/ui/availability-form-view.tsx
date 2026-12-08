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

/** A 24-hour time picker in half-hour steps; native time inputs follow the OS clock format instead. */
function TimeSelect({ label, value, end = false, onChange }: { label: string; value: string; end?: boolean; onChange: (value: string) => void }) {
  const base = end ? [...HALF_HOURS.slice(1), "24:00"] : HALF_HOURS;
  const options = base.includes(value) ? base : [value, ...base].sort();
  return (
    <select aria-label={label} className={`${input} !w-auto tabular-nums`} value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((t) => (
        <option key={t} value={t}>
          {t}
        </option>
      ))}
    </select>
  );
}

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
        className="flex max-h-[min(44rem,calc(100dvh-2rem))] flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) onSave();
        }}
      >
        <header className="flex items-start justify-between gap-4 border-b border-line px-5 pb-3 pt-4">
          <div>
            <h2 id="availability-dialog" className="m-0 font-display text-lg font-bold">
              Tus horarios
            </h2>
            <p className={`${smallMuted} m-0 mt-0.5`}>Los miembros reservan dentro de estos horarios, hasta 14 días adelante.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="grid size-9 shrink-0 place-items-center rounded-control text-muted transition-colors duration-150 hover:bg-[color-mix(in_srgb,var(--ink)_6%,transparent)] hover:text-ink"
          >
            <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </header>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 py-4">
        <div className="grid gap-3 sm:grid-cols-2">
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
          <label className={fieldLabel}>
            Duración de cada sesión
            <select className={input} value={value.slotMinutes} onChange={(e) => onSlotMinutes(Number(e.target.value) as SlotMinutes)}>
              {SLOT_MINUTES.map((m) => (
                <option key={m} value={m}>
                  {m} minutos
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-col">
          {DAYS.map(({ day, label }) => {
            const ranges = value.weekly[day];
            return (
              <div key={day} className="grid gap-x-3 gap-y-1.5 border-t border-line py-2 sm:grid-cols-[6.5rem_1fr]">
                <span className="py-1.5 text-small font-semibold">{label}</span>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                  {ranges.length === 0 ? <span className="text-small text-muted">Sin horarios</span> : null}
                  {ranges.map((range, i) => (
                    <span key={i} className="flex items-center gap-1.5 text-small">
                      <TimeSelect label={`${label}, desde ${i + 1}`} value={range.start} onChange={(v) => onChangeRange(day, i, "start", v)} />
                      <span aria-hidden="true">a</span>
                      <TimeSelect label={`${label}, hasta ${i + 1}`} value={range.end} end onChange={(v) => onChangeRange(day, i, "end", v)} />
                      <Button variant="ghost" size="sm" aria-label={`Quitar horario ${i + 1} del ${label.toLowerCase()}`} onClick={() => onRemoveRange(day, i)}>
                        Quitar
                      </Button>
                    </span>
                  ))}
                  <Button variant="ghost" size="sm" aria-label={`Agregar horario el ${label.toLowerCase()}`} onClick={() => onAddRange(day)}>
                    + Horario
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        </div>

        <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-line px-5 py-3">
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
