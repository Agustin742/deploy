import Link from "next/link";
import type { HealthReason } from "@/features/admin-metrics/domain/health";
import { memberPath } from "@/features/admin-metrics/ui/admin-tabs";
import { HEALTH_COPY, reasonText } from "@/features/admin-metrics/ui/progress-marks";
import { CONTACT_SNOOZE_DAYS, type ReachOutEntry } from "../domain/reach-out";

/** Chips shown before the rest folds into "+N"; three fit one line beside the team sidebar. */
const VISIBLE = 3;

function shortReason(reason: HealthReason, daysInactive: number | null): string {
  switch (reason) {
    case "never_back":
      return "nunca volvió";
    case "inactive":
    case "away":
      return `${daysInactive} días sin entrar`;
    case "no_apps":
      return "sin postulaciones";
    case "behind_goal":
      return "atrás en su meta";
    default:
      return "";
  }
}

function contactLabel(days: number | null): string {
  if (days === null) return "Sin contactos registrados";
  if (days === 0) return "Último contacto hoy";
  if (days === 1) return "Último contacto ayer";
  return `Último contacto hace ${days} días`;
}

function ReachOutChip({ entry: { member: m, daysSinceContact, askedForHelp } }: { entry: ReachOutEntry }) {
  const name = m.name || m.email;
  const reason = askedForHelp ? "pidió ayuda" : shortReason(m.reason, m.daysInactive);
  const why = askedForHelp ? "Pidió ayuda: mirá su Seguimiento" : reasonText(m.reason, m.daysInactive);
  return (
    <li>
      <Link
        href={memberPath(m.id)}
        title={`${why}. ${contactLabel(daysSinceContact)}.`}
        className="flex items-center gap-1.5 rounded-full border border-line py-0.5 pl-0.5 pr-2.5 text-small transition-colors duration-150 hover:border-line-strong hover:bg-[color-mix(in_srgb,var(--ink)_4%,transparent)]"
      >
        <span
          aria-hidden="true"
          className="grid size-[22px] shrink-0 place-items-center rounded-full font-display text-caption font-extrabold"
          style={{
            color: `var(--${HEALTH_COPY[m.health].tone})`,
            background: `color-mix(in srgb, var(--${HEALTH_COPY[m.health].tone}) 16%, transparent)`,
          }}
        >
          {(name.trim()[0] ?? "?").toUpperCase()}
        </span>
        <span className="max-w-[14rem] truncate font-semibold">{name}</span>
        {reason ? <span className={`whitespace-nowrap ${askedForHelp ? "font-semibold text-warn" : "text-muted"}`}>{reason}</span> : null}
      </Link>
    </li>
  );
}

/**
 * Members to write to now, as one line above the numbers: each chip opens the member, whose
 * Seguimiento logs the contact. Past `VISIBLE` chips the rest fold behind "+N".
 */
export function ReachOutPanel({ entries }: { entries: ReachOutEntry[] }) {
  const shown = entries.slice(0, VISIBLE);
  const rest = entries.slice(VISIBLE);
  return (
    <section
      aria-labelledby="reach-out"
      className="mb-6 flex flex-col gap-2.5 rounded-card border border-line bg-surface px-4 py-2.5 sm:flex-row sm:items-start sm:gap-4"
    >
      <h2 id="reach-out" className="m-0 flex shrink-0 items-baseline gap-2 whitespace-nowrap py-1 font-display text-base font-bold">
        Para contactar
        <span className="tabular-nums text-muted">{entries.length}</span>
      </h2>
      {entries.length ? (
        <ul className="m-0 flex min-w-0 flex-1 list-none flex-wrap items-center gap-1.5 p-0" title={`Marcá “Lo contacté” en su Seguimiento y sale de acá por ${CONTACT_SNOOZE_DAYS} días.`}>
          {shown.map((e) => (
            <ReachOutChip key={e.member.id} entry={e} />
          ))}
          {rest.length ? (
            <li>
              <details className="group">
                <summary className="cursor-pointer list-none rounded-full border border-dashed border-line px-2.5 py-0.5 text-small font-semibold text-muted hover:text-ink">
                  +{rest.length}
                </summary>
                <ul className="m-0 mt-2 flex list-none flex-wrap gap-2 p-0">
                  {rest.map((e) => (
                    <ReachOutChip key={e.member.id} entry={e} />
                  ))}
                </ul>
              </details>
            </li>
          ) : null}
        </ul>
      ) : (
        <p className="m-0 py-1 text-small text-muted">Nadie por ahora: todos van en ritmo o ya los contactaste esta semana.</p>
      )}
    </section>
  );
}
