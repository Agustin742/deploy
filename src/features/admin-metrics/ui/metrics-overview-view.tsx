import Link from "next/link";
import { BarRow, Chip, EmptyState, Kpi } from "@/shared/ui/primitives";
import { gridTwo, kpiGrid, panel, smallMuted } from "@/shared/ui/styles";
import type { Overview } from "../domain/overview";
import { memberPath } from "./admin-tabs";
import { lastSeenLabel, pctLabel } from "./format";

/** Members inactive for this many days (or who never came back) are highlighted. */
const INACTIVE_DAYS = 7;

const sectionTitle = "mb-3 font-display text-section font-bold";
const th = "px-3 py-2 text-left text-caption font-semibold uppercase tracking-[0.04em] text-muted";
const td = "px-3 py-2.5 align-top tabular-nums";

export function MetricsOverviewView({ overview }: { overview: Overview }) {
  const { totals, sources, states, members } = overview;
  return (
    <div className="pt-4">
      <h1 className="text-2xl font-extrabold">Métricas</h1>
      <p className="mb-5 mt-1 text-muted">
        Qué hacen tus usuarios en la app. Solo ves números: nunca el contenido de sus CVs, postulaciones o notas.
      </p>

      <section aria-labelledby="metrics-people" className="mb-6">
        <h2 id="metrics-people" className={sectionTitle}>
          Usuarios
        </h2>
        <div className={kpiGrid}>
          <Kpi value={totals.members} label="Registrados" />
          <Kpi value={totals.invitedPending} label="Invitados que nunca entraron" />
          <Kpi value={totals.active7} label="Activos en los últimos 7 días" />
          <Kpi value={totals.active30} label="Activos en los últimos 30 días" />
        </div>
      </section>

      <section aria-labelledby="metrics-activity" className="mb-6">
        <h2 id="metrics-activity" className={sectionTitle}>
          Actividad de los últimos 30 días
        </h2>
        <div className={kpiGrid}>
          <Kpi value={totals.logins30} label="Ingresos" />
          <Kpi value={totals.cvUploads30} label="CVs subidos" />
          <Kpi value={totals.reports30} label="Informes guardados" />
          <Kpi value={totals.apps} label="Postulaciones en total" />
          <Kpi value={totals.sentThisMonth} label="Enviadas este mes" />
        </div>
      </section>

      <div className={`${gridTwo} mb-6`}>
        <section className={panel} aria-labelledby="metrics-sources">
          <h2 id="metrics-sources" className={sectionTitle}>
            Por dónde postulan
          </h2>
          {sources.length ? (
            sources.map((s) => <BarRow key={s.name} label={s.name} title={s.name} pct={s.pct} value={s.count} />)
          ) : (
            <p className={smallMuted}>Todavía no hay postulaciones enviadas.</p>
          )}
        </section>
        <section className={panel} aria-labelledby="metrics-states">
          <h2 id="metrics-states" className={sectionTitle}>
            Estado de las postulaciones
          </h2>
          {states.map((s) => (
            <BarRow key={s.estado} label={s.estado} pct={s.pct} value={s.count} tone={s.tone} />
          ))}
        </section>
      </div>

      <section aria-labelledby="metrics-members">
        <h2 id="metrics-members" className={sectionTitle}>
          Cada usuario
        </h2>
        <p className={`${smallMuted} mb-3`}>Primero quienes llevan más tiempo sin entrar.</p>
        {members.length === 0 ? (
          <EmptyState title="Todavía no hay usuarios">Cuando alguien con acceso entre a la app, lo vas a ver acá.</EmptyState>
        ) : (
          <div className="overflow-x-auto rounded-card border border-line bg-surface">
            <table className="w-full min-w-[760px] border-collapse text-small">
              <thead className="border-b border-line">
                <tr>
                  <th scope="col" className={th}>
                    Usuario
                  </th>
                  <th scope="col" className={th}>
                    Última actividad
                  </th>
                  <th scope="col" className={th}>
                    Postulaciones
                  </th>
                  <th scope="col" className={th}>
                    Este mes / meta
                  </th>
                  <th scope="col" className={th}>
                    Respuesta
                  </th>
                  <th scope="col" className={th}>
                    Ingresos
                  </th>
                  <th scope="col" className={th}>
                    CVs
                  </th>
                  <th scope="col" className={th}>
                    Informes
                  </th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => {
                  const inactive = m.daysInactive === null || m.daysInactive >= INACTIVE_DAYS;
                  return (
                    <tr key={m.id} className="border-b border-line last:border-b-0">
                      <th scope="row" className={`${td} text-left font-normal`}>
                        <Link href={memberPath(m.id)} className="font-semibold text-ink underline-offset-2 hover:underline">
                          {m.name || m.email}
                        </Link>
                        <div className="break-all text-caption text-muted">{m.email}</div>
                      </th>
                      <td className={td}>
                        {inactive ? <Chip tone="warn">{lastSeenLabel(m.daysInactive)}</Chip> : lastSeenLabel(m.daysInactive)}
                      </td>
                      <td className={td}>{m.apps}</td>
                      <td className={td}>
                        {m.sentThisMonth}
                        {m.goal ? ` / ${m.goal}` : ""}
                        {m.goalPct !== null ? <span className="text-muted"> ({m.goalPct}%)</span> : null}
                      </td>
                      <td className={td}>{pctLabel(m.responseRate)}</td>
                      <td className={td}>{m.logins}</td>
                      <td className={td}>{m.cvUploads}</td>
                      <td className={td}>{m.reports}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
