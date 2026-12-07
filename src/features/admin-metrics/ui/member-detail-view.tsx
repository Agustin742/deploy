import Link from "next/link";
import { CountChart } from "@/shared/ui/count-chart";
import { BarRow, Chip, Kpi } from "@/shared/ui/primitives";
import { gridTwo, kpiGrid, panel, smallMuted } from "@/shared/ui/styles";
import type { NameCount, UserDetail } from "../domain/user-detail";
import { METRICS_PATH } from "./admin-tabs";
import { dateLabel, pctLabel } from "./format";

export interface MemberDetailViewProps {
  member: { name: string; email: string; joinedAt: string };
  detail: UserDetail;
}

const sectionTitle = "mb-3 font-display text-section font-bold";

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

export function MemberDetailView({ member, detail }: MemberDetailViewProps) {
  const { summary, weeks, totals, onboarding, records } = detail;
  const weekLabels = weeks.map((w) => `Semana del ${dateLabel(w.monday)}`);
  const weekShort = weeks.map((w) => dateLabel(w.monday).slice(0, 5));
  const current = weeks.length - 1;

  return (
    <div className="pt-4">
      <Link href={METRICS_PATH} className="text-small text-muted hover:text-ink">
        ← Todas las métricas
      </Link>
      <h1 className="mt-2 break-all text-2xl font-extrabold">{member.name || member.email}</h1>
      <p className="mb-5 mt-1 text-muted">
        {member.email} · se sumó el {dateLabel(member.joinedAt)}
      </p>

      <section aria-labelledby="member-kpis" className="mb-6">
        <h2 id="member-kpis" className="sr-only">
          Números principales
        </h2>
        <div className={kpiGrid}>
          <Kpi value={summary.totalApps} label="Postulaciones en total" />
          <Kpi value={summary.goal ? `${summary.sentThisMonth} / ${summary.goal}` : summary.sentThisMonth} label="Enviadas este mes / meta" />
          <Kpi value={pctLabel(summary.responseRate)} label="Tasa de respuesta" />
          <Kpi value={summary.inProgress} label="En proceso" />
          <Kpi value={pctLabel(summary.avgMatch)} label="Match promedio" />
          <Kpi value={totals.logins} label="Ingresos" />
          <Kpi value={totals.cvUploads} label="CVs subidos" />
          <Kpi value={totals.reports} label="Informes guardados" />
        </div>
      </section>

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
        <section className={panel} aria-labelledby="member-states">
          <h2 id="member-states" className={sectionTitle}>
            Estado de sus postulaciones
          </h2>
          {summary.states.map((s) => (
            <BarRow key={s.estado} label={s.estado} pct={s.pct} value={s.count} tone={s.tone} />
          ))}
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
              <span className="font-mono tabular-nums">
                {onboarding.modules} de {onboarding.modulesTotal}
              </span>
            </li>
            <li className="flex items-center justify-between gap-3 text-small">
              Días con búsqueda este mes
              <span className="font-mono tabular-nums">{detail.searchDaysThisMonth}</span>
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
                <span className="font-mono tabular-nums">{records[r.key]}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
