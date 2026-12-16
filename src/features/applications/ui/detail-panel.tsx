"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { MatchView } from "@/features/matching/ui/match-view";
import { fmtDate } from "@/shared/lib/dates";
import { Select } from "@/shared/ui/primitives";
import { btn, btnDanger, btnGhost, btnGhostDanger, btnPrimary, input, row } from "@/shared/ui/styles";
import { AFTER_INTERVIEW, byNewest, hasNotes, isPrepKnown, PREP, type Question } from "../domain/next-step";
import type { DetailPanel } from "../store/applications-ui";
import { AiReport } from "./ai-report";
import type { ApplicationDetailViewProps } from "./application-detail-view";

type PanelProps = ApplicationDetailViewProps & { panel: DetailPanel };

const label = "block font-semibold";
const two = "grid gap-x-4 gap-y-4 @xl:grid-cols-2";
const subtitle = "mt-3 text-[1.0625rem] font-bold";

/** An open card: it takes the place of the overview until "Listo". */
export function DetailPanelView(p: PanelProps) {
  const interview = p.panel.interviewId ? (p.app.entrevistas ?? []).find((e) => e.id === p.panel.interviewId) : undefined;
  const title = interview
    ? interview.etapa
      ? `Entrevista: ${interview.etapa}`
      : "Entrevista"
    : { match: "Match con tu CV", contacto: "Contacto", notas: "Notas", preparacion: "Preparación", entrevistas: "Entrevistas", oferta: "Oferta y empresa" }[p.panel.id];

  return (
    <section
      data-panel={p.panel.id}
      aria-label={title}
      style={{ viewTransitionName: `app-${p.panel.id}` }}
      className="min-h-96 scroll-mt-20 rounded-card border border-line bg-surface p-4 @xl:p-7"
    >
      <div className="mb-5 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 data-panel-title tabIndex={-1} className="break-words text-2xl font-extrabold outline-none!">
            {title}
          </h3>
          <p className="text-small text-muted">Se guarda solo</p>
        </div>
        <button type="button" className={btnPrimary} onClick={p.onClosePanel}>
          Listo
        </button>
      </div>
      <div className="grid max-w-[47.5rem] gap-4">{interview ? <InterviewPanel {...p} interviewId={interview.id} /> : <PanelContent {...p} />}</div>
    </section>
  );
}

function Field({ p, path, text, hint, rows, type = "text" }: { p: PanelProps; path: string; text: string; hint?: string; rows?: number; type?: "text" | "date" }) {
  const value = String(read(p, path) ?? "");
  const onChange = (e: { target: { value: string } }) => p.onField(path, e.target.value, type === "date");
  return (
    <label className={label}>
      {text}
      {rows ? (
        <textarea className={`${input} mt-1.5 resize-y font-normal leading-normal`} rows={rows} value={value} placeholder={hint} onChange={onChange} />
      ) : (
        <input className={`${input} mt-1.5 min-h-11 font-normal`} type={type} value={value} placeholder={hint} onChange={onChange} />
      )}
    </label>
  );
}

/** Reads the value an edit path points to (the paths `applyAppEdit` writes). */
function read({ app }: PanelProps, path: string): unknown {
  if (path.startsWith("ficha.")) return app.ficha?.[path.slice(6) as keyof typeof app.ficha];
  if (path.startsWith("ent:")) {
    const [, id, key] = path.split(":");
    return (app.entrevistas ?? []).find((e) => e.id === id)?.[key as "etapa"];
  }
  return app[path as "empresa"];
}

/** Common answers one tap away; "Otra" opens a text field, and a saved custom value keeps it open. */
function Choice({ p, path, text, options }: { p: PanelProps; path: string; text: string; options: readonly string[] }) {
  const value = String(read(p, path) ?? "");
  const [other, setOther] = useState(false);
  const custom = other || (value !== "" && !options.includes(value));
  const chip =
    "min-h-10 cursor-pointer rounded-control border border-line-strong px-3.5 py-1.5 font-medium hover:bg-soft aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-bg";
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 font-semibold">{text}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            className={chip}
            aria-pressed={!custom && value === o}
            onClick={() => {
              setOther(false);
              p.onField(path, value === o ? "" : o, true);
            }}
          >
            {o}
          </button>
        ))}
        <button
          type="button"
          className={chip}
          aria-pressed={custom}
          onClick={() => {
            setOther(!custom);
            p.onField(path, "", true);
          }}
        >
          Otra
        </button>
      </div>
      {custom ? (
        <input className={`${input} mt-2 min-h-11`} aria-label={`${text} Otra`} value={value} onChange={(e) => p.onField(path, e.target.value, false)} />
      ) : null}
    </fieldset>
  );
}

/** Guided questions: one open at a time. Typing saves; "Guardar y seguir" opens the next one without an answer. */
function Questions({
  list,
  known,
  answer,
  onAnswer,
}: {
  list: readonly Question[];
  known: (key: string) => boolean;
  answer: (key: string) => string;
  onAnswer: (key: string, text: string) => void;
}) {
  const [open, setOpen] = useState<string | null>(() => list.find((q) => !known(q.key))?.key ?? null);
  const field = useRef<HTMLTextAreaElement>(null);
  const moved = useRef(false);
  const id = useId();

  // Focus follows the question the person moved to, never the first render (the panel title has it then).
  useEffect(() => {
    if (!moved.current) return;
    field.current?.focus({ preventScroll: true });
    field.current?.closest("li")?.scrollIntoView?.({ block: "nearest" });
  }, [open]);

  const go = (key: string | null) => {
    moved.current = true;
    setOpen(key);
  };
  const next = (from: string) => go(list.slice(list.findIndex((q) => q.key === from) + 1).find((q) => !known(q.key))?.key ?? null);

  return (
    <ul className="divide-y divide-line border-y border-line">
      {list.map((q) => {
        const text = answer(q.key);
        const done = known(q.key);
        return q.key === open ? (
          <li key={q.key} className="scroll-mb-24 py-3.5 pb-4 @xl:pl-9">
            <label htmlFor={`${id}-${q.key}`} className="text-[1.0625rem] font-bold">
              {q.label}
            </label>
            <textarea
              ref={field}
              id={`${id}-${q.key}`}
              className={`${input} mt-1.5 resize-y leading-normal`}
              rows={2}
              value={text}
              placeholder={q.hint}
              onChange={(e) => onAnswer(q.key, e.target.value)}
            />
            <div className={`${row} mt-2.5`}>
              <button type="button" className={text.trim() ? btnPrimary : btn} onClick={() => next(q.key)}>
                {text.trim() ? "Guardar y seguir" : "Saltar"}
              </button>
            </div>
          </li>
        ) : (
          <li key={q.key}>
            <button type="button" className="flex min-h-12 w-full cursor-pointer items-start gap-3 py-3 text-left hover:bg-soft/55" onClick={() => go(q.key)}>
              <span
                className={`mt-px grid size-[22px] flex-none place-items-center rounded-full border-2 ${done ? "border-ok bg-ok text-surface" : "border-line-strong"}`}
              >
                {done ? (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Listo">
                    <path d="m5 12 5 5L20 7" />
                  </svg>
                ) : null}
              </span>
              <span className="min-w-0">
                <b className="block font-semibold">{q.label}</b>
                {text.trim() ? <span className="line-clamp-3 whitespace-pre-line break-words text-muted">{text}</span> : null}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function InterviewPanel({ interviewId, ...p }: PanelProps & { interviewId: string }) {
  const path = (key: string) => `ent:${interviewId}:${key}`;
  const answer = (key: string) => String(read(p, path(key)) ?? "");
  return (
    <>
      <div className="max-w-64">
        <Field p={p} path={path("fecha")} text="¿Qué día?" type="date" />
      </div>
      <Choice p={p} path={path("etapa")} text="¿De qué tipo?" options={["Recursos humanos", "Técnica", "Con el líder", "Final"]} />
      <h4 className={subtitle}>¿Cómo te fue?</h4>
      <Questions
        key={interviewId}
        list={AFTER_INTERVIEW}
        known={(key) => answer(key).trim() !== ""}
        answer={answer}
        onAnswer={(key, text) => p.onField(path(key), text, false)}
      />
      <div>
        <button type="button" className={btnGhostDanger} onClick={() => p.onRemoveInterview(interviewId)}>
          Eliminar entrevista
        </button>
      </div>
    </>
  );
}

function PanelContent(p: PanelProps): ReactNode {
  const { app: a } = p;
  switch (p.panel.id) {
    case "match":
      return <MatchPanel {...p} />;
    case "contacto":
      return (
        <>
          <Field p={p} path="reclutador" text="¿Quién lleva la búsqueda?" hint="Nombre" />
          <Field p={p} path="contacto" text="¿Cómo le escribís?" hint="LinkedIn o email" />
          <Field p={p} path="respuesta" text="¿Qué te respondieron?" rows={2} />
        </>
      );
    case "notas":
      return (
        <>
          <Field p={p} path="proximos" text="¿Qué sigue?" hint="Por ejemplo: mandar el portfolio el lunes" rows={2} />
          <Field p={p} path="comentarios" text="Algo más para recordar" rows={5} />
        </>
      );
    case "preparacion":
      return (
        <>
          <p className="text-muted">Respondé lo que ya sepas. Lo demás lo completás después.</p>
          <Questions
            list={PREP}
            known={(key) => isPrepKnown(a, key)}
            answer={(key) => a.pre?.[key]?.txt ?? ""}
            onAnswer={(key, text) => p.onPrep(key, text, false)}
          />
        </>
      );
    case "entrevistas": {
      const list = byNewest(a.entrevistas ?? []);
      return (
        <>
          {list.length ? (
            <ul className="divide-y divide-line border-y border-line">
              {list.map((i) => (
                <li key={i.id}>
                  <button
                    type="button"
                    className="flex min-h-14 w-full cursor-pointer items-center gap-4 py-3 text-left hover:bg-soft/55"
                    onClick={() => p.onOpen({ id: "entrevistas", interviewId: i.id, from: "entrevistas" })}
                  >
                    <span className="w-20 flex-none font-mono tabular-nums">{i.fecha ? fmtDate(i.fecha) : "Sin fecha"}</span>
                    <span className="min-w-0">
                      <b className="block break-words font-semibold">{i.etapa || "Entrevista"}</b>
                      <span className="text-muted">{hasNotes(i) ? "Con notas" : (i.fecha ?? "") >= p.today ? "Próxima" : "Contá cómo te fue"}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">Cuando tengas una, anotá cómo te fue.</p>
          )}
          <div>
            <button type="button" className={list.length ? btn : btnPrimary} onClick={p.onNewInterview}>
              Agregar entrevista
            </button>
          </div>
        </>
      );
    }
    case "oferta":
      return <OfferPanel {...p} />;
  }
}

function MatchPanel(p: PanelProps) {
  // Stays while the person types, even once the text is long enough for a result.
  const [askJd] = useState(!p.app.jd.trim());
  return (
    <>
      {askJd ? <Field p={p} path="jd" text="Descripción del puesto" hint="Pegala tal cual, sin ordenar nada" rows={8} /> : null}
      <MatchView match={p.match} onGoCv={p.onGoCv} />
      <div>
        <button type="button" className={btnGhost} onClick={p.report.onRecalc}>
          Recalcular
        </button>
      </div>
      <AiReport app={p.app} onField={p.onField} {...p.report} />
    </>
  );
}

function OfferPanel(p: PanelProps) {
  const { app: a } = p;
  const fuentes = p.sources.includes(a.fuente) || !a.fuente ? p.sources : [...p.sources, a.fuente];
  return (
    <>
      <div className={two}>
        <Field p={p} path="empresa" text="Empresa" />
        <Field p={p} path="puesto" text="Puesto" />
        <Field p={p} path="fecha" text="Fecha de postulación" type="date" />
        <label className={label}>
          ¿Dónde la encontraste?
          <Select value={a.fuente} onChange={(e) => p.onField("fuente", e.target.value, true)} wrapperClassName="mt-1.5" className="min-h-11 font-normal">
            <option value="">—</option>
            {fuentes.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </label>
      </div>
      <Field p={p} path="link" text="Link de la oferta" hint="https://…" />
      <Choice p={p} path="ficha.modalidad" text="Modalidad" options={["Remoto", "Híbrido", "Presencial"]} />
      <Field p={p} path="jd" text="Descripción del puesto" hint="Pegala tal cual, sin ordenar nada" rows={6} />
      <h4 className={subtitle}>Sobre la empresa</h4>
      <div className={two}>
        <Field p={p} path="ficha.industria" text="Industria" />
        <Field p={p} path="ficha.tamano" text="Tamaño" />
      </div>
      <Field p={p} path="ficha.valores" text="Misión y valores" rows={2} />
      <Field p={p} path="ficha.cultura" text="Cultura" hint="Lo que viste en Glassdoor o LinkedIn" rows={2} />
      <Field p={p} path="ficha.notas" text="Gente conocida y novedades" rows={2} />
      <div className={row}>
        {p.confirmDel ? (
          <>
            <span>¿Eliminar esta postulación?</span>
            <button type="button" className={btnDanger} onClick={p.onDelYes}>
              Sí, eliminar
            </button>
            <button type="button" className={btn} onClick={p.onDelNo}>
              Cancelar
            </button>
          </>
        ) : (
          <button type="button" className={btnGhostDanger} onClick={p.onDelAsk}>
            Eliminar postulación
          </button>
        )}
      </div>
    </>
  );
}
