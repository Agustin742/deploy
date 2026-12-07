import Link from "next/link";
import { CountChart } from "@/shared/ui/count-chart";
import { BarRow, EmptyState } from "@/shared/ui/primitives";
import { panel, smallMuted } from "@/shared/ui/styles";
import type { Health } from "../domain/health";
import type { MemberSummary, Overview } from "../domain/overview";
import type { MentorFilter, Team } from "../domain/team";
import { METRICS_PATH, memberPath } from "./admin-tabs";
import { dateLabel, lastSeenLabel } from "./format";
import { GoalMeter, HEALTH_COPY, HealthBadge, reasonText, StageBar, StageLegend } from "./progress-marks";

/** `?ver=` values of the roster filter. */
export type RosterFilter = "todos" | "atencion" | "inactivos";

const FILTER_HEALTH: Record<Exclude<RosterFilter, "todos">, Health> = { atencion: "attention", inactivos: "inactive" };

export const parseRosterFilter = (raw: unknown): RosterFilter =>
  raw === "atencion" || raw === "inactivos" ? raw : "todos";

/** The Métricas URL for a roster filter and a mentor filter, leaving out the defaults. */
export function metricsHref(ver: RosterFilter, mentor: MentorFilter = "todos"): string {
  const params = new URLSearchParams();
  if (ver !== "todos") params.set("ver", ver);
  if (mentor !== "todos") params.set("mentor", mentor);
  const query = params.toString();
  return query ? `${METRICS_PATH}?${query}` : METRICS_PATH;
}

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

/** The owner's team: one card per part of the program, each a filter for everything below it. */
function TeamSection({ team, filter }: { team: TeamView; filter: RosterFilter }) {
  const cards: Array<{ key: MentorFilter; title: string; lines: string[] }> = [
    { key: "todos", title: "Todo el programa", lines: [`${team.ownerPool + team.admins.reduce((n, a) => n + a.members, 0)} postulantes`] },
    { key: "owner", title: "A tu cargo", lines: [team.ownerPool === 1 ? "1 postulante" : `${team.ownerPool} postulantes`] },
    ...team.admins.map((a) => ({
      key: a.email,
      title: a.name || a.email,
      lines: [
        `${a.members === 1 ? "1 postulante" : `${a.members} postulantes`} · ${a.active7} activos esta semana`,
        a.needAttention || a.inactive
          ? [a.needAttention ? `${a.needAttention} necesitan atención` : "", a.inactive ? `${a.inactive} inactivos` : ""].filter(Boolean).join(" · ")
          : "Todos al día",
        a.daysInactive === null
          ? "Todavía no entró"
          : `Entró: ${lastSeenLabel(a.daysInactive).toLowerCase()} · ${a.logins30 === 1 ? "1 ingreso" : `${a.logins30} ingresos`} en 30 días`,
      ],
    })),
  ];
  return (
    <section aria-labelledby="team" className="mb-8">
      <h2 id="team" className={`${sectionTitle} mb-1`}>
        Tu equipo
      </h2>
      <p className={`${smallMuted} mb-3`}>Elegí a quién mirar: todo lo de abajo se filtra por esa parte del programa.</p>
      <nav aria-label="Filtrar por quién acompaña" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => {
          const active = c.key === team.mentor;
          return (
            <Link
              key={c.key}
              href={metricsHref(filter, c.key)}
              aria-current={active ? "page" : undefined}
              className={`block min-w-0 rounded-card border p-4 transition-colors duration-150 ${
                active ? "border-ink bg-[color-mix(in_srgb,var(--ink)_6%,transparent)]" : "border-line bg-surface hover:border-line-strong"
              }`}
            >
              <span className="block truncate font-semibold text-ink">{c.title}</span>
              {c.lines.map((line) => (
                <span key={line} className="mt-0.5 block text-caption text-muted">
                  {line}
                </span>
              ))}
            </Link>
          );
        })}
      </nav>
    </section>
  );
}

export function MetricsOverviewView({
  overview,
  filter = "todos",
  team,
}: {
  overview: Overview;
  filter?: RosterFilter;
  /** Owners only: the team of admins and the current mentor filter. */
  team?: TeamView;
}) {
  const { totals, weeks, sources } = overview;
  const current = weeks.length - 1;
  return (
    <div className="pt-4">
      <h1 className="text-2xl font-extrabold">Métricas</h1>
      <p className="mb-6 mt-1 text-muted">
        Cómo avanza cada postulante. Solo ves números: nunca el contenido de sus CVs, postulaciones o notas.
      </p>

      {team && team.admins.length ? <TeamSection team={team} filter={filter} /> : null}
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
    </div>
  );
}
