import type { CSSProperties } from "react";
import { Chip } from "@/shared/ui/primitives";
import { STAGES, type Health, type HealthReason, type StageCounts, type StageKey } from "../domain/health";

/** One color per stage, from the app's semantic palette: grays before an answer, accent while it moves, then the outcome. */
export const STAGE_COLOR: Record<StageKey, string> = {
  // Not sent yet: striped, so it reads as "planned" next to the solid gray of a sent one waiting for an answer.
  draft: "repeating-linear-gradient(135deg, color-mix(in srgb, var(--muted) 55%, transparent) 0 3px, transparent 3px 6px)",
  waiting: "color-mix(in srgb, var(--muted) 75%, transparent)",
  active: "var(--accent)",
  offer: "var(--ok)",
  rejected: "var(--bad)",
};

export const HEALTH_COPY: Record<Health, { label: string; tone: "ok" | "warn" | "bad"; hint: string }> = {
  on_track: { label: "En ritmo", tone: "ok", hint: "Entró en la última semana, ya envió postulaciones y va al ritmo de su meta." },
  attention: { label: "Necesita atención", tone: "warn", hint: "Lleva de 7 a 14 días sin entrar, no envió postulaciones o va lejos de su meta." },
  inactive: { label: "Inactivo", tone: "bad", hint: "Más de 14 días sin entrar, o nunca volvió." },
};

export function reasonText(reason: HealthReason, daysInactive: number | null): string | null {
  switch (reason) {
    case "never_back":
      return "No volvió después de registrarse";
    case "inactive":
    case "away":
      return `Hace ${daysInactive} días que no entra`;
    case "no_apps":
      return "Todavía no envió postulaciones";
    case "behind_goal":
      return "Va por debajo del ritmo de su meta";
    default:
      return null;
  }
}

export function HealthBadge({ health }: { health: Health }) {
  const copy = HEALTH_COPY[health];
  return (
    <span className="whitespace-nowrap">
      <Chip tone={copy.tone}>{copy.label}</Chip>
    </span>
  );
}

/** Applications of one member (or the whole group) stacked by stage, left to right in process order. */
export function StageBar({ stages, className = "" }: { stages: StageCounts; className?: string }) {
  const total = STAGES.reduce((sum, s) => sum + stages[s.key], 0);
  const summary = STAGES.filter((s) => stages[s.key]).map((s) => `${s.label}: ${stages[s.key]}`);
  return (
    <div
      role="img"
      aria-label={total ? `Postulaciones por etapa. ${summary.join(", ")}.` : "Sin postulaciones"}
      className={`flex h-2.5 gap-px overflow-hidden rounded-full bg-soft ${className}`}
    >
      {STAGES.map((s) =>
        stages[s.key] ? (
          <span
            key={s.key}
            title={`${s.label}: ${stages[s.key]}`}
            className="h-full first:rounded-l-full last:rounded-r-full"
            style={{ width: `${(stages[s.key] / total) * 100}%`, background: STAGE_COLOR[s.key] }}
          />
        ) : null,
      )}
    </div>
  );
}

/** Stage legend with each stage's count, so it doubles as the group's totals. */
export function StageLegend({ stages }: { stages: StageCounts }) {
  return (
    <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1.5 p-0 text-small text-muted">
      {STAGES.map((s) => (
        <li key={s.key} className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: STAGE_COLOR[s.key] }} />
          {s.label}
          <span className="font-semibold tabular-nums text-ink">{stages[s.key]}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Sent this month against the monthly goal, with a tick where an even pace would be today.
 * Without a goal it says so instead of drawing an empty meter.
 */
export function GoalMeter({ sent, goal, expected }: { sent: number; goal: number; expected: number }) {
  if (goal <= 0) {
    return (
      <div className="text-small">
        <span className="font-semibold tabular-nums">{sent}</span>{" "}
        <span className="text-muted">{sent === 1 ? "enviada" : "enviadas"} este mes · sin meta</span>
      </div>
    );
  }
  const pct = Math.min(100, (sent / goal) * 100);
  const tick = Math.min(100, (expected / goal) * 100);
  const behind = sent < expected;
  return (
    <div className="min-w-[150px]">
      <div className="mb-1 flex items-baseline justify-between gap-2 text-small">
        <span>
          <span className="font-semibold tabular-nums">{sent}</span>
          <span className="text-muted"> de {goal}</span>
        </span>
        <span className="text-caption text-muted">debería llevar {expected}</span>
      </div>
      <div
        role="img"
        aria-label={`${sent} de ${goal} postulaciones este mes; a ritmo parejo hoy serían ${expected}.`}
        className="relative h-2 rounded-full bg-soft"
      >
        <span
          className="absolute inset-y-0 left-0 rounded-full"
          style={{ width: `${pct}%`, background: behind ? "var(--warn)" : "var(--ok)" } as CSSProperties}
        />
        <span aria-hidden="true" className="absolute -inset-y-1 w-0.5 rounded-full bg-ink" style={{ left: `calc(${tick}% - 1px)` }} />
      </div>
    </div>
  );
}
