"use client";

import type { ReactNode, Ref } from "react";
import type { Application, MatchResult } from "@/features/state/domain/types";
import { parseD } from "@/shared/lib/dates";
import { buttonClass } from "@/shared/ui/styles";
import { byNewest, missingSkills, prepLeft, STAGES, upcomingInterview, type NextStep } from "../domain/next-step";
import type { DetailPanel, PanelId } from "../store/applications-ui";
import type { AiReportProps } from "./ai-report";
import { DetailPanelView } from "./detail-panel";
import { NextStepCard } from "./next-step-card";

const ENDINGS = [
  ["Rechazado", "Me rechazaron"],
  ["Sin respuesta", "Nunca respondieron"],
] as const;

export interface ApplicationDetailViewProps {
  ref?: Ref<HTMLElement>;
  app: Application;
  today: string;
  step: NextStep;
  match: MatchResult;
  sources: readonly string[];
  /** The card that is open, or null for the overview. */
  panel: DetailPanel | null;
  confirmDel: boolean;
  onBack: () => void;
  /** Called with the edit path of the field (see `applyAppEdit`) and whether to save right away. */
  onField: (path: string, value: string | boolean, immediate?: boolean) => void;
  onStatus: (estado: string) => void;
  onOpen: (panel: DetailPanel) => void;
  onClosePanel: () => void;
  onGoCv: () => void;
  onJd: (jd: string) => void;
  onPrep: (key: string, text: string, immediate: boolean) => void;
  onInterviewDate: (fecha: string) => void;
  onNewInterview: () => void;
  onRemoveInterview: (id: string) => void;
  /** "Nothing yet": the question waits some days. */
  onLater: () => void;
  onDecided: (accepted: boolean) => void;
  onHelp: () => void;
  onLearned: (text: string) => void;
  onDelAsk: () => void;
  onDelNo: () => void;
  onDelYes: () => void;
  report: Omit<AiReportProps, "app" | "onField">;
}

export function ApplicationDetailView({ ref, ...p }: ApplicationDetailViewProps) {
  const { app: a } = p;
  return (
    <section ref={ref} aria-label="Detalle de postulación" className="@container pb-8">
      <button type="button" className={`${buttonClass("ghost")} -ml-2 px-2`} onClick={p.onBack}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m15 18-6-6 6-6" />
        </svg>
        Postulaciones
      </button>

      <header className="mb-4 mt-1 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="view-title break-words text-title font-extrabold">{a.empresa || "Sin empresa"}</h2>
          <p className="break-words text-[1.0625rem] text-muted">{a.puesto || "Sin puesto"}</p>
        </div>
        {a.link ? (
          <a href={a.link} target="_blank" rel="noopener" className={buttonClass()}>
            Ver la oferta
          </a>
        ) : null}
      </header>

      <Stages estado={a.estado} onStatus={p.onStatus} />

      {p.panel ? <DetailPanelView {...p} panel={p.panel} /> : <Overview {...p} />}
    </section>
  );
}

function Stages({ estado, onStatus }: { estado: string; onStatus: (estado: string) => void }) {
  const at = STAGES.findIndex((s) => s === estado);
  return (
    <>
      <nav aria-label="Etapa de la postulación" className="grid grid-cols-3 gap-y-2 @2xl:grid-cols-6">
        {STAGES.map((s, i) => (
          <button
            key={s}
            type="button"
            aria-current={i === at ? "step" : undefined}
            onClick={() => onStatus(s)}
            className={`min-h-12 cursor-pointer border-b-4 pb-2.5 pr-2 text-left leading-tight transition-colors ${
              i <= at ? "border-accent text-ink" : "border-[color-mix(in_srgb,var(--ink)_16%,var(--bg))] text-muted hover:border-line-strong"
            } ${i === at ? "font-bold" : "font-medium"}`}
          >
            {s}
          </button>
        ))}
      </nav>
      <div className="mb-5 mt-2 flex flex-wrap items-center gap-x-1 text-small text-muted">
        <span>¿No siguió?</span>
        {ENDINGS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={estado === value}
            onClick={() => onStatus(value)}
            className="min-h-8 cursor-pointer px-1.5 underline decoration-line-strong underline-offset-[3px] hover:text-ink aria-pressed:font-bold aria-pressed:text-ink"
          >
            {label}
          </button>
        ))}
      </div>
    </>
  );
}

const tones = {
  plain: "border-[color-mix(in_srgb,var(--ink)_20%,var(--bg))] bg-surface hover:bg-[color-mix(in_srgb,var(--ink)_4%,var(--surface))]",
  note: "border-transparent bg-tint-note hover:bg-[color-mix(in_srgb,var(--ink)_5%,var(--tint-note))]",
  prep: "border-transparent bg-tint-prep hover:bg-[color-mix(in_srgb,var(--ink)_5%,var(--tint-prep))]",
  ink: "border-transparent bg-ink text-bg hover:bg-[color-mix(in_srgb,var(--bg)_10%,var(--ink))]",
} as const;

/** One short fact and one button; the whole card is the button's hit area. */
function SummaryCard({
  id,
  title,
  action,
  tone = "plain",
  wide = false,
  onOpen,
  children,
}: {
  id: PanelId;
  title: string;
  action: string;
  tone?: keyof typeof tones;
  wide?: boolean;
  onOpen: (panel: DetailPanel) => void;
  children: ReactNode;
}) {
  return (
    <section
      data-card={id}
      style={{ viewTransitionName: `app-${id}` }}
      className={`relative flex min-w-0 flex-col rounded-card border p-5 pt-4 transition-colors ${tones[tone]} ${wide ? "@xl:col-span-2" : ""}`}
    >
      <h3 className="font-sans! text-body font-semibold">{title}</h3>
      <div className="mb-4 mt-2 grid gap-1">{children}</div>
      <button
        type="button"
        aria-label={`${action}: ${title}`}
        onClick={() => onOpen({ id })}
        className="btn mt-auto min-h-9 self-start border-current/45 bg-transparent px-3.5 py-1.5 text-inherit after:absolute after:inset-0 after:rounded-card after:content-[''] active:transform-none"
      >
        {action}
      </button>
    </section>
  );
}

const bigNumber = "font-display text-[2.75rem] font-extrabold leading-none tracking-[-0.03em] tabular-nums";
const strong = "break-words text-[1.0625rem] font-semibold leading-snug";

const longDate = (d: string) => parseD(d).toLocaleDateString("es-AR", { day: "numeric", month: "long" });
const shortMonth = (d: string) => parseD(d).toLocaleDateString("es-AR", { month: "short" });

function Fact({ label, value }: { label: string; value: string }) {
  return value ? (
    <div className="min-w-0">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={strong}>{value}</dd>
    </div>
  ) : null;
}

function Overview(p: ApplicationDetailViewProps) {
  const { app: a, match, onOpen } = p;
  const result = "err" in match ? null : match;
  const missing = missingSkills(result).slice(0, 2);
  const contact = a.reclutador.trim() || a.contacto.trim();
  const note = a.proximos.trim() || a.comentarios.trim();
  const left = prepLeft(a);
  const interview = upcomingInterview(a, p.today) ?? byNewest(a.entrevistas ?? [])[0];

  return (
    <div className="grid auto-rows-[minmax(9.5rem,auto)] gap-3 @xl:grid-cols-2 @4xl:grid-cols-4">
      <NextStepCard {...p} />

      <SummaryCard id="match" title="Match con tu CV" action={result ? "Ver detalle" : "Comparar"} onOpen={onOpen}>
        {result ? (
          <>
            <p className={bigNumber}>
              {result.pct}
              <span className="text-2xl">%</span>
            </p>
            <p className="break-words">{missing.length ? `Te falta${missing.length > 1 ? "n" : ""} ${missing.join(" y ")}` : "Tenés las skills que piden"}</p>
          </>
        ) : (
          <p>¿Cuánto coincide con vos?</p>
        )}
      </SummaryCard>

      <SummaryCard id="contacto" title="Contacto" action={contact ? "Editar" : "Agregar"} onOpen={onOpen}>
        {contact ? (
          <>
            <p className={strong}>{contact}</p>
            {a.reclutador.trim() && a.contacto.trim() ? <p className="[overflow-wrap:anywhere]">{a.contacto}</p> : null}
          </>
        ) : (
          <p>¿Quién lleva la búsqueda?</p>
        )}
      </SummaryCard>

      <SummaryCard id="notas" title="Notas" action={note ? "Editar" : "Escribir"} tone="note" wide onOpen={onOpen}>
        <p className="line-clamp-2 max-w-[34ch] break-words text-section font-medium">{note || "Lo que no te querés olvidar"}</p>
      </SummaryCard>

      <SummaryCard
        id="preparacion"
        title="Preparación"
        action={left === 0 ? "Repasar" : left === 8 ? "Empezar" : "Completar"}
        tone="prep"
        onOpen={onOpen}
      >
        {left ? (
          <>
            <p className={bigNumber}>{left}</p>
            <p>{left === 1 ? "cosa por averiguar" : "cosas por averiguar"}</p>
          </>
        ) : (
          <p className={strong}>Todo averiguado</p>
        )}
      </SummaryCard>

      <SummaryCard id="entrevistas" title="Entrevistas" action={interview ? "Ver todas" : "Agregar"} tone="ink" onOpen={onOpen}>
        {interview ? (
          <>
            {interview.fecha ? (
              <p className={bigNumber}>
                {parseD(interview.fecha).getDate()} <span className="text-2xl">{shortMonth(interview.fecha)}</span>
              </p>
            ) : (
              <p className={strong}>Sin fecha</p>
            )}
            <p className="break-words">{interview.etapa || "Entrevista"}</p>
          </>
        ) : (
          <p>Todavía no tenés ninguna</p>
        )}
      </SummaryCard>

      <SummaryCard id="oferta" title="Oferta y empresa" action={a.jd.trim() ? "Editar" : "Completar"} wide onOpen={onOpen}>
        <dl className="flex flex-wrap gap-x-7 gap-y-2">
          <Fact label="Fecha" value={a.fecha ? longDate(a.fecha) : ""} />
          <Fact label="Fuente" value={a.fuente} />
          <Fact label="Modalidad" value={a.ficha?.modalidad ?? ""} />
        </dl>
      </SummaryCard>
    </div>
  );
}
