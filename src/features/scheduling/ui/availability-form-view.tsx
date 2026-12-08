"use client";

import { Button } from "@/shared/ui/primitives";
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
}: AvailabilityFormViewProps) {
  const zones = COMMON_ZONES.includes(value.timezone) ? COMMON_ZONES : [value.timezone, ...COMMON_ZONES];
  return (
    <section aria-labelledby="availability" className="rounded-card border border-line bg-surface px-4 py-3">
      <details className="group" open={!hasAnyHours(value) || undefined}>
      <summary className="flex cursor-pointer list-none items-baseline justify-between gap-3 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <h2 id="availability" className="m-0 font-display text-base font-bold">
            Tus horarios
          </h2>
          <span className={`${smallMuted} block`}>{hoursSummary(value)}</span>
        </span>
        <span className="shrink-0 text-small font-semibold text-accent group-open:hidden">Editar</span>
        <span className="hidden shrink-0 text-small font-semibold text-accent group-open:inline">Cerrar</span>
      </summary>
      <p className={`${smallMuted} m-0 mt-2`}>Los miembros reservan dentro de estos horarios, hasta 14 días adelante.</p>
      <form
        className="mt-3 flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) onSave();
        }}
      >
        <div className="grid gap-3">
          <label className={fieldLabel}>
            Zona horaria
            <select className={input} value={value.timezone} onChange={(e) => onTimezone(e.target.value)}>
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
                      <input
                        type="time"
                        className={`${input} !w-auto`}
                        aria-label={`${label}, desde ${i + 1}`}
                        value={range.start}
                        onChange={(e) => onChangeRange(day, i, "start", e.target.value)}
                      />
                      <span aria-hidden="true">a</span>
                      <input
                        type="time"
                        className={`${input} !w-auto`}
                        aria-label={`${label}, hasta ${i + 1}`}
                        value={range.end}
                        onChange={(e) => onChangeRange(day, i, "end", e.target.value)}
                      />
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

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
          <div className="min-w-0 text-small">
            {error ? (
              <p role="alert" className="m-0 text-[var(--bad)]">
                {error}
              </p>
            ) : saved ? (
              <p role="status" className="m-0 text-muted">
                Horarios guardados.
              </p>
            ) : null}
          </div>
          <Button type="submit" variant="primary" busy={busy}>
            Guardar horarios
          </Button>
        </div>
      </form>
      </details>
    </section>
  );
}
