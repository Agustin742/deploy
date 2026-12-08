import Link from "next/link";
import { memberPath } from "@/features/admin-metrics/ui/admin-tabs";
import { HealthBadge, reasonText } from "@/features/admin-metrics/ui/progress-marks";
import { panel, smallMuted } from "@/shared/ui/styles";
import { CONTACT_SNOOZE_DAYS, type ReachOutEntry } from "../domain/reach-out";

function contactLabel(days: number | null): string {
  if (days === null) return "Sin contactos registrados";
  if (days === 0) return "Último contacto hoy";
  if (days === 1) return "Último contacto ayer";
  return `Último contacto hace ${days} días`;
}

/** Members to write to now, first on Métricas so the recruiter sees them before the numbers. */
export function ReachOutPanel({ entries }: { entries: ReachOutEntry[] }) {
  return (
    <section className={`${panel} mb-8`} aria-labelledby="reach-out">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id="reach-out" className="font-display text-section font-bold">
          Para contactar{entries.length ? <span className="ml-2 tabular-nums text-muted">{entries.length}</span> : null}
        </h2>
        <p className={smallMuted}>Marcá “Lo contacté” en su Seguimiento y sale de la lista por {CONTACT_SNOOZE_DAYS} días.</p>
      </div>
      {entries.length ? (
        <ul className="m-0 flex list-none flex-col p-0">
          {entries.map(({ member: m, daysSinceContact }) => (
            <li
              key={m.id}
              className="relative flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-t border-line py-3 transition-colors duration-150 hover:bg-[color-mix(in_srgb,var(--ink)_4%,transparent)]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  aria-hidden="true"
                  className="grid size-9 shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--accent)_18%,transparent)] font-display text-small font-extrabold text-accent"
                >
                  {((m.name || m.email).trim()[0] ?? "?").toUpperCase()}
                </span>
                <div className="min-w-0">
                  {/* The link covers the whole row, so any part of it opens the member. */}
                  <Link href={memberPath(m.id)} className="font-semibold after:absolute after:inset-0 after:content-['']">
                    {m.name || m.email}
                  </Link>
                  <p className="m-0 text-small text-muted">{reasonText(m.reason, m.daysInactive)}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 pl-12 sm:pl-0">
                <span className="text-small text-muted">{contactLabel(daysSinceContact)}</span>
                <HealthBadge health={m.health} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className={`${smallMuted} m-0`}>Nadie para contactar ahora: todos van en ritmo o ya los contactaste esta semana.</p>
      )}
    </section>
  );
}
