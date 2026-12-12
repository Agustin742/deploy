import Link from "next/link";
import type { ReactNode } from "react";
import { SmartRadar } from "@/features/plan/ui/smart-radar";
import { CountChart } from "@/shared/ui/count-chart";
import { BarRow, Chip } from "@/shared/ui/primitives";
import { gridTwo, panel, smallMuted } from "@/shared/ui/styles";
import type { NameCount, UserDetail } from "../domain/user-detail";
import { METRICS_PATH } from "./admin-tabs";
import { dateLabel, lastSeenLabel, pctLabel } from "./format";
import { GoalMeter, HealthBadge, reasonText, StageBar, StageLegend } from "./progress-marks";

export interface MemberDetailViewProps {
  member: { name: string; email: string; joinedAt: string };
  detail: UserDetail;
  /** The staff's follow-up notes, shown under the member's status. */
  followUp?: ReactNode;
  /** The member's tasks panel, above the follow-up notes. */
  tasks?: ReactNode;
}

const sectionTitle = "mb-4 font-display text-section font-bold";

const ONBOARDING: Array<{ key: "cv" | "headline" | "goal" | "base" | "brand"; label: string }> = [
  { key: "cv", label: "CV cargado" },
  { key: "headline", label: "Titular del perfil" },
  { key: "goal", label: "Meta mensual definida" },
  { key: "base", label: "Base de carrera" },
  { key: "brand", label: "Marca personal" },
];

const RECORDS: Array<{ key: keyof UserDetail["records"]; label: string }> = [
  { key: "posts", label: "Publicaciones" },
  { key: "red", label: "Registros de red" },
  { key: "metricas", label: "Métricas de LinkedIn" },
  { key: "tiempos", label: "Registros de tiempo" },
  { key: "revisiones", label: "Revisiones" },
  { key: "empleadores", label: "Empleadores objetivo" },
  { key: "experimentos", label: "Experimentos" },
  { key: "descansos", label: "Días de descanso" },
];

function Counts({ items, empty }: { items: NameCount[]; empty: string }) {
  if (!items.length) return <p className={smallMuted}>{empty}</p>;
  const top = Math.max(1, ...items.map((i) => i.count));
  return items.map((i) => <BarRow key={i.name} label={i.name} title={i.name} pct={(i.count / top) * 100} value={i.count} />);
}

export function MemberDetailView({ member, detail, followUp, tasks }: MemberDetailViewProps) {
  const { summary, weeks, totals, onboarding, records, status } = detail;
  const weekLabels = weeks.map((w) => `Semana del ${dateLabel(w.monday)}`);
  const weekShort = weeks.map((w) => dateLabel(w.monday).slice(0, 5));
  const current = weeks.length - 1;

  return (
    <div className="pt-4">
      <Link href={METRICS_PATH} className="text-small text-muted hover:text-ink">
        ← Todas las métricas
      </Link>
      <div className="mb-6 mt-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className="grid size-12 shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--accent)_18%,transparent)] font-display text-xl font-extrabold text-accent"
          >
            {(member.name || member.email).trim()[0]?.toUpperCase() ?? "?"}
          </span>
          <div className="min-w-0">
            <h1 className="break-all text-2xl font-extrabold">{member.name || member.email}</h1>
            <p className="text-small text-muted">
              {member.email} · se sumó el {dateLabel(member.joinedAt)}
            </p>
          </div>
        </div>
        <div className="text-right">
          <HealthBadge health={status.health} />
          <p className="mt-1 text-small text-muted">{reasonText(status.reason, status.daysInactive) ?? lastSeenLabel(status.daysInactive)}</p>
        </div>
      </div>

      <section className={`${panel} mb-6`} aria-labelledby="member-status">
        <h2 id="member-status" className={sectionTitle}>
          Dónde está
        </h2>
        <div className="grid gap-6 md:grid-cols-[3fr_2fr]">
          <div>
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2 text-small">
              <span>
                <span className="font-semibold tabular-nums">{summary.totalApps}</span>{" "}
                <span className="text-muted">{summary.totalApps === 1 ? "postulación" : "postulaciones"}</span>
              </span>
              {status.furthest ? <span className="text-muted">Llegó hasta {status.furthest}</span> : null}
            </div>
            <StageBar stages={status.stages} className="mb-3 h-3.5" />
            <StageLegend stages={status.stages} />
          </div>
          <div>
            <p className="mb-2 text-small text-muted">Meta del mes</p>
            <GoalMeter sent={status.sentThisMonth} goal={status.goal} expected={status.expectedByNow} />
          </div>
        </div>
        <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-line pt-4 sm:grid-cols-4 lg:grid-cols-7">
          {[
            { label: "Tasa de respuesta", value: pctLabel(summary.responseRate) },
            { label: "En proceso", value: summary.inProgress },
            { label: "Match promedio", value: pctLabel(summary.avgMatch) },
            { label: "Ingresos", value: totals.logins },
            { label: "CVs subidos", value: totals.cvUploads },
            { label: "Informes guardados", value: totals.reports },
            { label: "Días con búsqueda este mes", value: detail.searchDaysThisMonth },
          ].map((x) => (
            <div key={x.label}>
              <dt className="text-caption text-muted">{x.label}</dt>
              <dd className="m-0 font-display text-xl font-extrabold tabular-nums">{x.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {tasks}
      {followUp}

      <div className={`${gridTwo} mb-6`}>
        <section className={panel} aria-labelledby="member-sent">
          <h2 id="member-sent" className={sectionTitle}>
            Postulaciones enviadas por semana
          </h2>
          <CountChart
            title="Postulaciones enviadas por semana"
            counts={weeks.map((w) => w.sent)}
            labels={weekLabels}
            shortLabels={weekShort}
            currentIndex={current}
          />
        </section>
        <section className={panel} aria-labelledby="member-logins">
          <h2 id="member-logins" className={sectionTitle}>
            Ingresos por semana
          </h2>
          <CountChart
            title="Ingresos por semana"
            counts={weeks.map((w) => w.logins)}
            labels={weekLabels}
            shortLabels={weekShort}
            currentIndex={current}
          />
        </section>
      </div>

      <div className={`${gridTwo} mb-6`}>
        <section className={panel} aria-labelledby="member-sources">
          <h2 id="member-sources" className={sectionTitle}>
            Por dónde postula
          </h2>
          {summary.sources.length ? (
            summary.sources.map((s) => <BarRow key={s.name} label={s.name} title={s.name} pct={s.pct} value={s.count} />)
          ) : (
            <p className={smallMuted}>Todavía no envió postulaciones.</p>
          )}
        </section>
        <section className={panel} aria-labelledby="member-interviews">
          <h2 id="member-interviews" className={sectionTitle}>
            Entrevistas por etapa
          </h2>
          <Counts items={detail.interviews} empty="Todavía no registró entrevistas." />
        </section>
        <section className={panel} aria-labelledby="member-objectives">
          <h2 id="member-objectives" className={sectionTitle}>
            Objetivos del Plan
          </h2>
          <Counts items={detail.objectives} empty="Todavía no cargó objetivos." />
        </section>
      </div>

      <section className={`${panel} mb-6`} aria-labelledby="member-areas">
        <h2 id="member-areas" className={sectionTitle}>
          Avance por área este mes
        </h2>
        <p className={`${smallMuted} -mt-2 mb-4`}>Cuántos de sus objetivos del mes (semanales y mensuales) hizo en cada área.</p>
        <SmartRadar
          areas={detail.areas}
          text={{
            empty: "Este mes todavía no tiene objetivos con un área.",
            few: "El rombo aparece cuando sus objetivos estén en 3 áreas o más.",
          }}
        />
      </section>

      <div className={gridTwo}>
        <section className={panel} aria-labelledby="member-onboarding">
          <h2 id="member-onboarding" className={sectionTitle}>
            Configuración
          </h2>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {ONBOARDING.map((o) => (
              <li key={o.key} className="flex items-center justify-between gap-3 text-small">
                {o.label}
                {onboarding[o.key] ? <Chip tone="ok">Listo</Chip> : <Chip tone="neutral">Pendiente</Chip>}
              </li>
            ))}
            <li className="flex items-center justify-between gap-3 text-small">
              Módulos activados
              <span className="font-semibold tabular-nums">
                {onboarding.modules} de {onboarding.modulesTotal}
              </span>
            </li>
          </ul>
        </section>
        <section className={panel} aria-labelledby="member-records">
          <h2 id="member-records" className={sectionTitle}>
            Registros
          </h2>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {RECORDS.map((r) => (
              <li key={r.key} className="flex items-center justify-between gap-3 text-small">
                {r.label}
                <span className="font-semibold tabular-nums">{records[r.key]}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
