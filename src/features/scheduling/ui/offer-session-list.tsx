import Link from "next/link";
import { memberPath } from "@/features/admin-metrics/ui/admin-tabs";
import { HEALTH_COPY, reasonText } from "@/features/admin-metrics/ui/progress-marks";
import { SESSION_GAP_DAYS, type SessionSuggestion } from "../domain/session-suggestions";

/** Rows shown before the rest folds behind "N más". */
const VISIBLE = 5;

/** "Nunca tuvo una sesión", "Última sesión hace 4 semanas". */
export function sessionGapLabel(days: number | null): string {
  if (days === null) return "Nunca tuvo una sesión";
  if (days < 14) return days <= 1 ? "Tuvo sesión hace poco" : `Última sesión hace ${days} días`;
  return `Última sesión hace ${Math.floor(days / 7)} semanas`;
}

function SuggestionRow({ suggestion: { member: m, daysSinceSession } }: { suggestion: SessionSuggestion }) {
  const name = m.name || m.email;
  const tone = HEALTH_COPY[m.health].tone;
  const health = m.health === "on_track" ? null : reasonText(m.reason, m.daysInactive);
  return (
    <li>
      <Link
        href={memberPath(m.id)}
        className="-mx-1.5 flex items-start gap-2.5 rounded-md px-1.5 py-1.5 transition-colors duration-150 hover:bg-[color-mix(in_srgb,var(--ink)_4%,transparent)]"
      >
        <span
          aria-hidden="true"
          className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full font-display text-caption font-extrabold"
          style={{ color: `var(--${tone})`, background: `color-mix(in srgb, var(--${tone}) 16%, transparent)` }}
        >
          {(name.trim()[0] ?? "?").toUpperCase()}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-small font-semibold">{name}</span>
          <span className="block text-caption text-muted">
            {sessionGapLabel(daysSinceSession)}
            {health ? <span style={{ color: `var(--${tone})` }}> · {health}</span> : null}
          </span>
        </span>
      </Link>
    </li>
  );
}

/**
 * Who to offer a session to: members with nothing booked who are falling behind, never had a
 * session, or had the last one weeks ago. Each row opens the member.
 */
export function OfferSessionList({ suggestions }: { suggestions: SessionSuggestion[] }) {
  const shown = suggestions.slice(0, VISIBLE);
  const rest = suggestions.slice(VISIBLE);
  return (
    <section aria-labelledby="offer-session" className="rounded-card border border-line bg-surface px-4 py-3">
      <h2 id="offer-session" className="m-0 flex items-baseline gap-2 font-display text-base font-bold">
        Ofreceles una sesión
        <span className="tabular-nums text-muted">{suggestions.length}</span>
      </h2>
      {suggestions.length ? (
        <>
          <p className="m-0 mt-0.5 text-caption text-muted">Sin nada agendado: van atrasados o pasaron {SESSION_GAP_DAYS / 7} semanas desde la última.</p>
          <ul className="m-0 mt-2 flex list-none flex-col p-0">
            {shown.map((s) => (
              <SuggestionRow key={s.member.id} suggestion={s} />
            ))}
          </ul>
          {rest.length ? (
            <details className="group mt-1">
              <summary className="cursor-pointer list-none text-small font-semibold text-accent hover:underline">
                <span className="group-open:hidden">{rest.length} más</span>
                <span className="hidden group-open:inline">Mostrar menos</span>
              </summary>
              <ul className="m-0 mt-1 flex list-none flex-col p-0">
                {rest.map((s) => (
                  <SuggestionRow key={s.member.id} suggestion={s} />
                ))}
              </ul>
            </details>
          ) : null}
        </>
      ) : (
        <p className="m-0 mt-1 text-small text-muted">Todos tienen una sesión agendada o reciente.</p>
      )}
    </section>
  );
}
