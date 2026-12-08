import Link from "next/link";
import type { ReactNode } from "react";
import { CountChart } from "@/shared/ui/count-chart";
import { BarRow, EmptyState } from "@/shared/ui/primitives";
import { panel, smallMuted } from "@/shared/ui/styles";
import type { Health } from "../domain/health";
import type { MemberSummary, Overview } from "../domain/overview";
import type { MentorFilter, Team } from "../domain/team";
import { memberPath, metricsHref, type RosterFilter } from "./admin-tabs";
import { dateLabel, lastSeenLabel } from "./format";
import { GoalMeter, HEALTH_COPY, HealthBadge, reasonText, StageBar, StageLegend } from "./progress-marks";

export { metricsHref, type RosterFilter };

const FILTER_HEALTH: Record<Exclude<RosterFilter, "todos">, Health> = { atencion: "attention", inactivos: "inactive" };

export const parseRosterFilter = (raw: unknown): RosterFilter =>
  raw === "atencion" || raw === "inactivos" ? raw : "todos";

/** What the owner sees on top of an admin's view: her team and which part of it is shown. */
export interface TeamView extends Team {
  mentor: MentorFilter;
}

const sectionTitle = "font-display text-section font-bold";
const HEALTH_KEYS: Health[] = ["on_track", "attention", "inactive"];

/** The group split by health: one proportional strip, then each part with its count and what it means. */
function GroupHealth({ overview }: { overview: Overview }) {
  const { health, totals } = overview;
  const total = Math.max(1, totals.members);
  return (
    <section className={`${panel} mb-8`} aria-labelledby="group-health">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id="group-health" className={sectionTitle}>
          Cómo está tu grupo
        </h2>
        <p className={smallMuted}>
          {totals.members} registrados · {totals.active7} entraron esta semana
          {totals.invitedPending ? ` · ${totals.invitedPending} invitados todavía no entraron` : ""}
        </p>
      </div>
      <div
        role="img"
        aria-label={HEALTH_KEYS.map((h) => `${HEALTH_COPY[h].label}: ${health[h]}`).join(", ")}
        className="mb-5 flex h-3 gap-0.5 overflow-hidden rounded-full bg-soft"
      >
        {HEALTH_KEYS.map((h) =>
          health[h] ? (
            <span key={h} className="h-full" style={{ width: `${(health[h] / total) * 100}%`, background: `var(--${HEALTH_COPY[h].tone})` }} />
          ) : null,
        )}
      </div>
      <ul className="m-0 grid list-none gap-5 p-0 sm:grid-cols-3">
        {HEALTH_KEYS.map((h) => (
          <li key={h} className="min-w-0">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-[2rem] font-extrabold leading-none tabular-nums" style={{ color: `var(--${HEALTH_COPY[h].tone})` }}>
                {health[h]}
              </span>
              <span className="font-semibold">{HEALTH_COPY[h].label}</span>
            </div>
            <p className="mt-1 text-small text-muted">{HEALTH_COPY[h].hint}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function FilterLinks({
  filter,
  health,
  total,
  mentor,
}: {
  filter: RosterFilter;
  health: Overview["health"];
  total: number;
  mentor: MentorFilter;
}) {
  const options: Array<{ key: RosterFilter; label: string; count: number }> = [
    { key: "todos", label: "Todos", count: total },
    { key: "atencion", label: "Necesitan atención", count: health.attention },
    { key: "inactivos", label: "Inactivos", count: health.inactive },
  ];
  return (
    <nav aria-label="Filtrar postulantes" className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const active = o.key === filter;
        return (
          <Link
            key={o.key}
            href={metricsHref(o.key, mentor)}
            aria-current={active ? "page" : undefined}
            className={`rounded-full border px-3 py-1 text-small font-semibold transition-colors duration-150 ${
              active ? "border-ink bg-ink text-bg" : "border-line text-muted hover:border-line-strong hover:text-ink"
            }`}
          >
            {o.label} <span className="tabular-nums opacity-75">{o.count}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function Initial({ name }: { name: string }) {
  return (
    <span
      aria-hidden="true"
      className="grid size-9 shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--accent)_18%,transparent)] font-display text-small font-extrabold text-accent"
    >
      {(name.trim()[0] ?? "?").toUpperCase()}
    </span>
  );
}

function Count({ n, one, many }: { n: number; one: string; many: string }) {
  return (
    <>
      <span className="tabular-nums text-ink">{n}</span> {n === 1 ? one : many}
    </>
  );
}

const th = "px-4 py-2.5 text-left text-caption font-semibold text-muted";
const td = "px-4 py-3.5 align-middle";

function MemberRow({ m, showMentor }: { m: MemberSummary; showMentor: boolean }) {
  const reason = reasonText(m.reason, m.daysInactive);
  const total = m.apps;
  return (
    <tr className="relative border-t border-line transition-colors duration-150 hover:bg-[color-mix(in_srgb,var(--ink)_4%,transparent)]">
      <th scope="row" className={`${td} text-left font-normal`}>
        <div className="flex items-center gap-3">
          <Initial name={m.name || m.email} />
          <div className="min-w-0">
            {/* The link covers the whole row, so any part of it opens the member. */}
            <Link
              href={memberPath(m.id)}
              className="font-semibold text-ink after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-card focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-accent"
            >
              {m.name || m.email}
            </Link>
            <div className="truncate text-caption text-muted">{m.email}</div>
            {showMentor ? (
              <div className="truncate text-caption text-muted">A cargo: {m.mentorEmail ?? "vos"}</div>
            ) : null}
          </div>
        </div>
      </th>
      <td className={td}>
        <HealthBadge health={m.health} />
        <div className="mt-1 text-caption text-muted">{reason ?? lastSeenLabel(m.daysInactive)}</div>
      </td>
      <td className={`${td} min-w-[200px]`}>
        {total ? (
          <>
            <StageBar stages={m.stages} />
            <div className="mt-1.5 text-caption text-muted">
              <span className="font-semibold tabular-nums text-ink">{total}</span> en total
              {m.furthest ? ` · llegó a ${m.furthest}` : ""}
            </div>
          </>
        ) : (
          <span className="text-small text-muted">Todavía ninguna</span>
        )}
      </td>
      <td className={td}>
        <GoalMeter sent={m.sentThisMonth} goal={m.goal} expected={m.expectedByNow} />
      </td>
      <td className={`${td} whitespace-nowrap text-caption text-muted`}>
        <Count n={m.logins} one="ingreso" many="ingresos" />
        <br />
        <Count n={m.cvUploads} one="CV" many="CVs" /> · <Count n={m.reports} one="informe" many="informes" />
      </td>
    </tr>
  );
}

function Roster({ overview, filter, team }: { overview: Overview; filter: RosterFilter; team?: TeamView }) {
  const mentor = team?.mentor ?? "todos";
  const members = filter === "todos" ? overview.members : overview.members.filter((m) => m.health === FILTER_HEALTH[filter]);
  return (
    <section aria-labelledby="roster" className="mb-8">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="roster" className={sectionTitle}>
            Tus postulantes
          </h2>
          <p className={`${smallMuted} mt-0.5`}>Primero quienes necesitan atención. Tocá una fila para ver el detalle.</p>
        </div>
        <FilterLinks filter={filter} health={overview.health} total={overview.totals.members} mentor={mentor} />
      </div>
      {overview.members.length === 0 ? (
        <EmptyState title="Todavía no hay usuarios">Cuando alguien con acceso entre a la app, lo vas a ver acá.</EmptyState>
      ) : members.length === 0 ? (
        <EmptyState title="Nadie en este grupo">
          <Link href={metricsHref("todos", mentor)} className="text-accent underline underline-offset-2">
            Ver a todos
          </Link>
        </EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-card border border-line bg-surface">
          <table className="w-full min-w-[880px] border-collapse text-small">
            <caption className="border-b border-line px-4 py-3 text-left">
              <span className="sr-only">Postulantes con su estado, postulaciones por etapa y meta del mes. </span>
              <StageLegend stages={overview.stages} />
            </caption>
            <thead>
              <tr>
                <th scope="col" className={th}>
                  Postulante
                </th>
                <th scope="col" className={th}>
                  Estado
                </th>
                <th scope="col" className={th}>
                  Postulaciones por etapa
                </th>
                <th scope="col" className={th}>
                  Meta del mes
                </th>
                <th scope="col" className={th}>
                  Actividad
                </th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <MemberRow key={m.id} m={m} showMentor={Boolean(team) && mentor === "todos"} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

interface TeamEntry {
  key: MentorFilter;
  label: string;
  count: number;
  /** Second line: what needs a look, or that all is well. */
  note: string;
  warn: boolean;
}

function teamEntries(team: TeamView): { program: TeamEntry[]; admins: TeamEntry[] } {
  const total = team.ownerPool + team.admins.reduce((n, a) => n + a.members, 0);
  return {
    program: [
      { key: "todos", label: "Todo el programa", count: total, note: "", warn: false },
      { key: "owner", label: "A tu cargo", count: team.ownerPool, note: "", warn: false },
    ],
    admins: team.admins.map((a) => {
      const pending = a.needAttention + a.inactive;
      return {
        key: a.email,
        label: a.name || a.email,
        count: a.members,
        note:
          a.daysInactive === null
            ? "Todavía no entró"
            : pending
              ? `${pending} para mirar`
              : a.members
                ? "Todos al día"
                : "Sin postulantes",
        warn: pending > 0,
      };
    }),
  };
}

function TeamLink({ entry, filter, active }: { entry: TeamEntry; filter: RosterFilter; active: boolean }) {
  return (
    <li>
      <Link
        href={metricsHref(filter, entry.key)}
        aria-current={active ? "page" : undefined}
        className={`flex items-start gap-3 rounded-control px-3 py-2 transition-colors duration-150 motion-reduce:transition-none ${
          active ? "bg-[color-mix(in_srgb,var(--ink)_9%,transparent)] text-ink" : "text-muted hover:bg-[color-mix(in_srgb,var(--ink)_5%,transparent)] hover:text-ink"
        }`}
      >
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-small ${active ? "font-semibold" : "font-medium"}`}>{entry.label}</span>
          {entry.note ? (
            <span className={`block truncate text-caption ${entry.warn ? "text-warn" : "text-muted"}`}>{entry.note}</span>
          ) : null}
        </span>
        <span className="pt-px text-small font-semibold tabular-nums">{entry.count}</span>
      </Link>
    </li>
  );
}

function TeamList({ team, filter }: { team: TeamView; filter: RosterFilter }) {
  const { program, admins } = teamEntries(team);
  return (
    <>
      <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
        {program.map((e) => (
          <TeamLink key={e.key} entry={e} filter={filter} active={e.key === team.mentor} />
        ))}
      </ul>
      <p className="mb-1 mt-4 px-3 text-caption font-semibold text-muted">
        Admins <span className="tabular-nums">{admins.length}</span>
      </p>
      <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
        {admins.map((e) => (
          <TeamLink key={e.key} entry={e} filter={filter} active={e.key === team.mentor} />
        ))}
      </ul>
    </>
  );
}

const mentorLabel = (team: TeamView) =>
  team.mentor === "todos"
    ? "Todo el programa"
    : team.mentor === "owner"
      ? "A tu cargo"
      : (team.admins.find((a) => a.email === team.mentor)?.name || team.mentor);

/**
 * The owner's team as a sidebar filter: one row per part of the program, so it stays short with many
 * admins. On narrow screens it folds into a disclosure above the dashboard.
 */
function TeamNav({ team, filter }: { team: TeamView; filter: RosterFilter }) {
  return (
    <>
      <details className="group mb-6 rounded-card border border-line bg-surface lg:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-small [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 truncate">
            <span className="text-muted">Viendo: </span>
            <span className="font-semibold">{mentorLabel(team)}</span>
          </span>
          <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4 shrink-0 text-muted transition-transform duration-150 group-open:rotate-180">
            <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </summary>
        <nav aria-label="Elegir a quién mirar" className="border-t border-line p-2">
          <TeamList team={team} filter={filter} />
        </nav>
      </details>
      <nav
        aria-label="Filtrar por quién acompaña"
        className="sticky top-6 hidden max-h-[calc(100vh-3rem)] overflow-y-auto border-r border-line pr-3 lg:block"
      >
        <p className="mb-2 px-3 font-display text-small font-bold">Tu equipo</p>
        <TeamList team={team} filter={filter} />
      </nav>
    </>
  );
}

/** What the current part of the program is, and for an admin, how the admin themself is doing. */
function FocusStrip({ team }: { team: TeamView }) {
  if (team.mentor === "todos") return null;
  const admin = team.admins.find((a) => a.email === team.mentor);
  const facts = admin
    ? [
        admin.name ? admin.email : null,
        admin.daysInactive === null ? "todavía no entró a la app" : `entró ${lastSeenLabel(admin.daysInactive).toLowerCase()}`,
        `${admin.logins30 === 1 ? "1 ingreso" : `${admin.logins30} ingresos`} en 30 días`,
      ].filter(Boolean)
    : ["postulantes sin admin asignado"];
  return (
    <section aria-label="Parte del programa elegida" className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-line pb-4">
      <h2 className="font-display text-section font-bold">{mentorLabel(team)}</h2>
      <p className="text-small text-muted">{facts.join(" · ")}</p>
    </section>
  );
}

export function MetricsOverviewView({
  overview,
  filter = "todos",
  team,
  reachOut,
}: {
  overview: Overview;
  filter?: RosterFilter;
  /** Owners only: the team of admins and the current mentor filter. */
  team?: TeamView;
  /** Who to contact now, shown above the numbers. */
  reachOut?: ReactNode;
}) {
  return (
    <div className="pt-4">
      <h1 className="text-2xl font-extrabold">Métricas</h1>
      <p className="mb-6 mt-1 text-muted">
        Cómo avanza cada postulante. Solo ves números: nunca el contenido de sus CVs, postulaciones o notas.
      </p>

      {team && team.admins.length ? (
        <div className="lg:grid lg:grid-cols-[216px_minmax(0,1fr)] lg:items-start lg:gap-6">
          <TeamNav team={team} filter={filter} />
          <div className="min-w-0">
            <FocusStrip team={team} />
            <Dashboard overview={overview} filter={filter} team={team} reachOut={reachOut} />
          </div>
        </div>
      ) : (
        <Dashboard overview={overview} filter={filter} team={team} reachOut={reachOut} />
      )}
    </div>
  );
}

function Dashboard({ overview, filter, team, reachOut }: { overview: Overview; filter: RosterFilter; team?: TeamView; reachOut?: ReactNode }) {
  const { totals, weeks, sources } = overview;
  const current = weeks.length - 1;
  return (
    <>
      {reachOut}
      <GroupHealth overview={overview} />
      <Roster overview={overview} filter={filter} team={team} />

      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <section className={panel} aria-labelledby="group-weeks">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <h2 id="group-weeks" className={sectionTitle}>
              Postulaciones enviadas por semana
            </h2>
            <p className={smallMuted}>
              {totals.sentThisMonth} este mes · {totals.apps} en total
            </p>
          </div>
          <CountChart
            title="Postulaciones enviadas por semana, todo el grupo"
            counts={weeks.map((w) => w.sent)}
            labels={weeks.map((w) => `Semana del ${dateLabel(w.monday)}`)}
            shortLabels={weeks.map((w) => dateLabel(w.monday).slice(0, 5))}
            currentIndex={current}
          />
          <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-line pt-4">
            {[
              { label: "Ingresos", value: totals.logins30 },
              { label: "CVs subidos", value: totals.cvUploads30 },
              { label: "Informes guardados", value: totals.reports30 },
            ].map((x) => (
              <div key={x.label}>
                <dt className="text-caption text-muted">{x.label}</dt>
                <dd className="m-0 font-display text-xl font-extrabold tabular-nums">{x.value}</dd>
              </div>
            ))}
            <p className="col-span-3 m-0 text-caption text-muted">En los últimos 30 días.</p>
          </dl>
        </section>
        <section className={panel} aria-labelledby="group-sources">
          <h2 id="group-sources" className={`${sectionTitle} mb-3`}>
            Por dónde postulan
          </h2>
          {sources.length ? (
            sources.map((s) => <BarRow key={s.name} label={s.name} title={s.name} pct={s.pct} value={s.count} />)
          ) : (
            <p className={smallMuted}>Todavía no hay postulaciones enviadas.</p>
          )}
        </section>
      </div>
    </>
  );
}
