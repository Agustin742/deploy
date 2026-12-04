"use client";

import { useState, type ReactNode } from "react";
import type { Objetivo } from "@/features/state/domain/types";
import { fmtDate, MESES } from "@/shared/lib/dates";
import { Bar, Chip, EmptyState, Notice, PageHead, Select, Tag } from "@/shared/ui/primitives";
import { btn, btnDanger, btnGhost, btnPrimary, btnSmall, fieldLabel, input, panel, row } from "@/shared/ui/styles";
import type { BoardVariable } from "../domain/board";
import { MAX_VARS } from "../domain/indicators";

export type PlanPeriod = "Semanal" | "Mensual";

export interface WeekVariableOption {
  id: string;
  name: string;
  description?: string;
}

export interface ModuleOption {
  mod: string;
  name: string;
  description: string;
  enabled: boolean;
}

export interface TextBlock {
  key: string;
  label: string;
  value: string;
}

export interface ObjectiveField {
  (id: string, field: keyof Objetivo, value: string, immediate: boolean): void;
}

export interface PlanViewProps {
  period: PlanPeriod;
  onPeriod: (period: PlanPeriod) => void;
  /** Monday of the planned week; the planned month is derived from it. */
  week: string;
  month: string;
  isCurrentWeek: boolean;
  onShift: (direction: -1 | 1) => void;

  variables: WeekVariableOption[];
  selected: string[];
  onToggleVariable: (id: string, checked: boolean) => void;

  /** Objectives of the planned week or month. */
  objectives: Objetivo[];
  /** Focus areas an objective of this period can be linked to. */
  areaOptions: string[];
  onAddObjective: () => void;
  onObjectiveField: ObjectiveField;
  onDeleteObjective: (id: string) => void;

  board: BoardVariable[];
  metas: Record<string, string>;
  onMeta: (key: string, value: string) => void;
  onGo: (tab: string) => void;

  modules: ModuleOption[];
  onToggleModule: (mod: string, enabled: boolean) => void;
  /** Direction block, shown while the "valores" module is on. */
  direction: TextBlock[] | null;
  onDirection: (key: string, value: string) => void;
  /** Personal brand block, shown while the "marca" module is on. */
  brand: TextBlock[] | null;
  onBrand: (key: string, value: string) => void;
}

const STATUS_STEPS = ["Pendiente", "En curso", "Hecho"] as const;
const STATUS_PCT: Record<string, number> = { Pendiente: 0, "En curso": 50, Hecho: 100 };

const monthName = (month: string) => `${MESES[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`;

/** Numbered step heading: the page reads top to bottom as 1 → 2 → 3. */
function Step({ n, title, hint, action, children }: { n: number; title: string; hint: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-10 first-of-type:mt-6" aria-labelledby={`plan-step-${n}`}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="grid size-8 shrink-0 place-items-center rounded-full bg-accent font-display text-small font-extrabold text-accent-ink"
          >
            {n}
          </span>
          <div>
            <h3 id={`plan-step-${n}`} className="font-display text-section font-bold">
              {title}
            </h3>
            <p className="mt-0.5 text-small text-muted">{hint}</p>
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function PeriodSwitch({ period, onPeriod }: Pick<PlanViewProps, "period" | "onPeriod">) {
  return (
    <div role="group" aria-label="Período del plan" className="inline-flex rounded-full border border-line-strong bg-surface p-1">
      {(["Semanal", "Mensual"] as const).map((p) => (
        <button
          key={p}
          type="button"
          aria-pressed={period === p}
          onClick={() => onPeriod(p)}
          className={`min-h-9 cursor-pointer rounded-full px-4 text-small font-semibold transition-colors motion-reduce:transition-none ${
            period === p ? "bg-ink text-bg" : "text-muted hover:text-ink"
          }`}
        >
          {p === "Semanal" ? "Semana" : "Mes"}
        </button>
      ))}
    </div>
  );
}

function StatusControl({ value, onChange }: { value: string; onChange: (estado: string) => void }) {
  return (
    <div role="group" aria-label="Estado" className="grid grid-cols-3 gap-1 rounded-control bg-soft p-1">
      {STATUS_STEPS.map((s) => {
        const on = value === s;
        return (
          <button
            key={s}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(s)}
            className={`min-h-9 cursor-pointer rounded-control px-2 text-small font-semibold transition-colors motion-reduce:transition-none ${
              on ? (s === "Hecho" ? "bg-ok text-bg" : "bg-surface text-ink shadow-card") : "text-muted hover:text-ink"
            }`}
          >
            {s}
          </button>
        );
      })}
    </div>
  );
}

function ObjectiveCard({
  objective: o,
  areaOptions,
  onField,
  onDelete,
}: {
  objective: Objetivo;
  areaOptions: string[];
  onField: ObjectiveField;
  onDelete: (id: string) => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const discarded = o.estado === "Descartado";
  const areas = o.variable && !areaOptions.includes(o.variable) ? [o.variable, ...areaOptions] : areaOptions;
  const set = (field: keyof Objetivo, immediate = false) => (e: { target: { value: string } }) =>
    onField(o.id, field, e.target.value, immediate);

  return (
    <article className={`${panel} ${discarded ? "opacity-60" : ""}`} aria-label={o.objetivo || "Objetivo sin redactar"}>
      <label className={fieldLabel}>
        Qué vas a hacer
        <textarea
          className={`${input} resize-y font-medium leading-normal text-ink`}
          rows={2}
          value={o.objetivo}
          placeholder="Ej. Postularme a 5 ofertas de frontend que pidan React"
          onChange={set("objetivo")}
        />
      </label>

      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <label className={fieldLabel}>
          Área
          <Select value={o.variable} onChange={set("variable", true)}>
            <option value="">Sin área</option>
            {areas.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </Select>
        </label>
        <label className={fieldLabel}>
          Cuántas veces o cuánto
          <input className={input} value={o.meta} placeholder="Ej. 5 postulaciones" onChange={set("meta")} />
        </label>
        <label className={fieldLabel}>
          Para cuándo
          <input className={input} type="date" value={o.plazo} onChange={set("plazo", true)} />
        </label>
      </div>

      {discarded ? (
        <p className="mt-4 text-small text-muted">
          Descartado.{" "}
          <button type="button" className="cursor-pointer font-semibold text-accent hover:underline" onClick={() => onField(o.id, "estado", "Pendiente", true)}>
            Retomar
          </button>
        </p>
      ) : (
        <div className="mt-4 grid gap-2">
          <StatusControl value={o.estado} onChange={(estado) => onField(o.id, "estado", estado, true)} />
          <Bar pct={STATUS_PCT[o.estado] ?? 0} tone={o.estado === "Hecho" ? "ok" : "accent"} />
        </div>
      )}

      {o.objetivo && !o.plazo ? (
        <div className="mt-3">
          <Notice tone="warn">Falta el plazo: ¿para cuándo lo querés tener?</Notice>
        </div>
      ) : null}

      <details className="faq-item group mt-4 border-t border-line pt-3">
        <summary className="faq-summary flex min-h-10 cursor-pointer list-none items-center justify-between gap-2 rounded-control text-small font-semibold text-muted hover:text-ink [&::-webkit-details-marker]:hidden">
          Más detalle (método SMART)
          <svg aria-hidden="true" viewBox="0 0 20 20" className="faq-chevron size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m5 7.5 5 5 5-5" />
          </svg>
        </summary>
        <div className="grid gap-3 pb-1 pt-2">
          <label className={fieldLabel}>
            Por qué me importa (qué valor mío expresa)
            <textarea className={`${input} resize-y leading-normal`} rows={2} value={o.valor} onChange={set("valor")} />
          </label>
          <label className={fieldLabel}>
            Cómo me acerca a una mejor vida laboral
            <textarea className={`${input} resize-y leading-normal`} rows={2} value={o.adapt} onChange={set("adapt")} />
          </label>
          <label className={fieldLabel}>
            Con qué cuento (tiempo, energía y apoyos)
            <textarea className={`${input} resize-y leading-normal`} rows={2} value={o.recursos} onChange={set("recursos")} />
          </label>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className={fieldLabel}>
              Cómo sé que avancé
              <input className={input} value={o.indicador} placeholder="Ej. postulaciones enviadas" onChange={set("indicador")} />
            </label>
            <label className={fieldLabel}>
              Tipo de indicador
              <Select value={o.tipoInd} onChange={set("tipoInd", true)}>
                <option value="Actividad">Actividad (lo que hago)</option>
                <option value="Resultado">Resultado (lo que avanza)</option>
              </Select>
            </label>
            <label className={fieldLabel}>
              Prioridad
              <Select value={o.prioridad} onChange={set("prioridad", true)}>
                {["Alta", "Media", "Baja"].map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </Select>
            </label>
          </div>
        </div>
      </details>

      <div className={`${row} mt-3 justify-end border-t border-line pt-3`}>
        {confirm ? (
          <>
            <span className="text-small">¿Eliminar este objetivo?</span>
            <button type="button" className={`${btnDanger} ${btnSmall}`} onClick={() => onDelete(o.id)}>
              Eliminar
            </button>
            <button type="button" className={`${btn} ${btnSmall}`} onClick={() => setConfirm(false)}>
              Cancelar
            </button>
          </>
        ) : (
          <>
            {discarded ? null : (
              <button type="button" className={`${btnGhost} ${btnSmall}`} onClick={() => onField(o.id, "estado", "Descartado", true)}>
                Descartar
              </button>
            )}
            <button type="button" className={`${btnGhost} ${btnSmall}`} onClick={() => setConfirm(true)}>
              Eliminar
            </button>
          </>
        )}
      </div>
    </article>
  );
}

function TextBlocks({ blocks, onChange, title }: { blocks: TextBlock[]; onChange: (key: string, value: string) => void; title: string }) {
  return (
    <div className={`${panel} mt-4`}>
      <h4 className="mb-3 text-base font-bold">{title}</h4>
      <div className="grid gap-3">
        {blocks.map((b) => (
          <label key={b.key} className={fieldLabel}>
            {b.label}
            <textarea className={`${input} resize-y leading-normal`} rows={2} value={b.value} onChange={(e) => onChange(b.key, e.target.value)} />
          </label>
        ))}
      </div>
    </div>
  );
}

function Board({ p }: { p: PlanViewProps }) {
  if (!p.selected.length) {
    return <EmptyState title="Todavía no elegiste un foco">Elegí arriba en qué te enfocás y acá ves tus números de la semana.</EmptyState>;
  }
  if (!p.isCurrentWeek) {
    return <Notice tone="info">Los números se muestran para la semana actual. Volvé a esta semana para verlos.</Notice>;
  }
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {p.board.map((v) => (
        <div key={v.id} className={panel}>
          <div className="mb-2 flex items-start justify-between gap-2.5">
            <b className="min-w-0">
              {v.name} {v.proposal ? <Chip>Propuesta a validar</Chip> : null}
            </b>
            <button type="button" className={`${btnGhost} ${btnSmall} shrink-0`} onClick={() => p.onGo(v.tab)}>
              Ir al registro →
            </button>
          </div>
          {v.rows.map((r) => (
            <div
              key={r.key}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 border-t border-line py-2.5 text-small sm:grid-cols-[minmax(0,1fr)_auto_5.5rem]"
            >
              <span className="flex min-w-0 flex-wrap items-center gap-2">
                <Tag result={r.kind === "res"}>{r.kind === "res" ? "Resultado" : "Actividad"}</Tag>
                <span>{r.label}</span>
              </span>
              <b className="text-right font-mono tabular-nums">{r.value}</b>
              {r.fixedGoal ? (
                <span className="col-span-full text-xs text-muted sm:col-span-1 sm:text-right">Meta: {r.fixedGoal}</span>
              ) : (
                <input
                  className={`${input} col-span-full min-h-8 py-1 text-small sm:col-span-1`}
                  value={p.metas[r.key] ?? ""}
                  placeholder="Meta"
                  aria-label={`Meta de ${r.label}`}
                  onChange={(e) => p.onMeta(r.key, e.target.value)}
                />
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function PlanView(p: PlanViewProps) {
  const weekly = p.period === "Semanal";
  const full = p.selected.length >= MAX_VARS;
  const active = p.objectives.filter((o) => o.estado !== "Descartado");
  const done = active.filter((o) => o.estado === "Hecho").length;
  const periodLabel = weekly ? `Semana del ${fmtDate(p.week)}` : monthName(p.month);
  let n = 0;

  return (
    <>
      <PageHead title="Plan">
        Elegí en qué te enfocás, escribí tus objetivos y marcá cómo vas.
      </PageHead>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <PeriodSwitch period={p.period} onPeriod={p.onPeriod} />
        <div className={row}>
          <button type="button" className={btn} aria-label={weekly ? "Semana anterior" : "Mes anterior"} onClick={() => p.onShift(-1)}>
            ←
          </button>
          <b className="min-w-[170px] text-center font-display">{periodLabel}</b>
          <button type="button" className={btn} aria-label={weekly ? "Semana siguiente" : "Mes siguiente"} onClick={() => p.onShift(1)}>
            →
          </button>
        </div>
      </div>

      {weekly ? (
        <Step
          n={++n}
          title="Tu foco de la semana"
          hint={
            <>
              Elegí hasta {MAX_VARS} áreas para trabajar.{" "}
              <Chip tone={full ? "warn" : "info"}>
                {p.selected.length} de {MAX_VARS}
              </Chip>
            </>
          }
        >
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {p.variables.map((v) => {
              const on = p.selected.includes(v.id);
              return (
                <button
                  key={v.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => p.onToggleVariable(v.id, !on)}
                  className={`flex min-h-12 cursor-pointer items-center gap-2.5 rounded-card border px-3 py-2.5 text-left transition-colors motion-reduce:transition-none ${
                    on
                      ? "border-accent bg-[color-mix(in_srgb,var(--accent)_12%,var(--surface))]"
                      : `border-line bg-surface hover:border-line-strong ${full ? "opacity-55" : ""}`
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`grid size-5 shrink-0 place-items-center rounded-full border ${on ? "border-accent bg-accent text-accent-ink" : "border-line-strong"}`}
                  >
                    {on ? (
                      <svg viewBox="0 0 20 20" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round">
                        <path d="m4.5 10.5 3.5 3.5 7.5-8" />
                      </svg>
                    ) : null}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-small font-semibold leading-snug">{v.name}</span>
                    {v.description ? <span className="mt-0.5 block text-caption text-muted">{v.description}</span> : null}
                  </span>
                </button>
              );
            })}
          </div>
        </Step>
      ) : null}

      <Step
        n={++n}
        title={weekly ? "Tus objetivos de la semana" : "Tus objetivos del mes"}
        hint="Pocos y concretos: qué vas a hacer, cuánto y para cuándo."
        action={
          <button type="button" className={btnPrimary} onClick={p.onAddObjective}>
            {weekly ? "+ Objetivo semanal" : "+ Objetivo mensual"}
          </button>
        }
      >
        {p.objectives.length ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {p.objectives.map((o) => (
              <ObjectiveCard key={o.id} objective={o} areaOptions={p.areaOptions} onField={p.onObjectiveField} onDelete={p.onDeleteObjective} />
            ))}
          </div>
        ) : (
          <EmptyState title={weekly ? "Sin objetivos semanales" : "Sin objetivos mensuales"}>
            Escribí uno con “{weekly ? "+ Objetivo semanal" : "+ Objetivo mensual"}”.
          </EmptyState>
        )}
      </Step>

      <Step n={++n} title="Cómo vas" hint="Lo que hiciste (actividad) y lo que avanzó (resultado) son cosas distintas: mirá las dos.">
        <div className={`${panel} mb-4`}>
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <span className="text-small font-semibold">Objetivos hechos</span>
            <b className="font-mono tabular-nums">
              {done} de {active.length}
            </b>
          </div>
          <Bar pct={active.length ? (done / active.length) * 100 : 0} tone={active.length && done === active.length ? "ok" : "accent"} />
        </div>
        {weekly ? <Board p={p} /> : null}
      </Step>

      <details className="faq-item group mt-10 rounded-card border border-line bg-surface px-5">
        <summary className="faq-summary flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 rounded-control py-3 font-semibold [&::-webkit-details-marker]:hidden">
          <span>
            Módulos opcionales
            <span className="ml-2 text-small font-normal text-muted">Propuestas a validar</span>
          </span>
          <svg aria-hidden="true" viewBox="0 0 20 20" className="faq-chevron size-5 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m5 7.5 5 5 5-5" />
          </svg>
        </summary>
        <div className="pb-5">
          <p className="mb-2 text-small text-muted">Activá solo los que quieras probar. No forman parte definitiva del programa hasta que se validen.</p>
          {p.modules.map((m) => (
            <label key={m.mod} className="flex cursor-pointer items-start gap-2.5 border-t border-line py-2.5">
              <input className="mt-1" type="checkbox" checked={m.enabled} onChange={(e) => p.onToggleModule(m.mod, e.target.checked)} />
              <span>
                <b>{m.name}</b> <Chip>Propuesta a validar</Chip>
                <span className="mt-0.5 block text-xs text-muted">{m.description}</span>
              </span>
            </label>
          ))}
          {p.direction ? <TextBlocks title="Dirección: valores y objetivo laboral" blocks={p.direction} onChange={p.onDirection} /> : null}
          {p.brand ? <TextBlocks title="Marca personal y propuesta de valor" blocks={p.brand} onChange={p.onBrand} /> : null}
        </div>
      </details>
    </>
  );
}
