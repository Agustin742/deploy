"use client";

import { useState } from "react";
import type { Objetivo } from "@/features/state/domain/types";
import { Bar, Notice, Select } from "@/shared/ui/primitives";
import { btn, btnDanger, btnGhost, btnPrimary, btnSmall, fieldLabel, input, panel, row } from "@/shared/ui/styles";
import { withViewTransition } from "@/shared/lib/view-transition";
import type { CoachArea } from "../domain/coach-variables";
import { addSuggestion, exampleFor, firstOpenStep, SMART_STEPS, smartDone, type SmartField } from "../domain/smart";

export interface ObjectiveField {
  (id: string, field: keyof Objetivo, value: string, immediate: boolean): void;
}

const STATUS_STEPS = ["Pendiente", "En curso", "Hecho"] as const;
const STATUS_PCT: Record<string, number> = { Pendiente: 0, "En curso": 50, Hecho: 100 };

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

/**
 * The five letters. The step being written is dark; a written clause shows a check. Tapping a letter opens it.
 */
function SmartLetters({ done, step, onStep }: { done: boolean[]; step: number; onStep: (i: number) => void }) {
  return (
    <div>
      <div role="group" aria-label="Método SMART" className="grid grid-cols-5 gap-1.5">
        {SMART_STEPS.map((s, i) => {
          const current = step === i;
          return (
            <button
              key={s.letter}
              type="button"
              aria-label={`${s.letter} · ${s.name}, ${done[i] ? "completo" : "falta"}`}
              aria-current={current ? "step" : undefined}
              onClick={() => onStep(i)}
              className={`relative flex min-h-11 cursor-pointer flex-col items-center justify-center rounded-control border px-1 py-1.5 transition-colors motion-reduce:transition-none ${
                current ? "border-ink bg-ink text-bg" : done[i] ? "border-accent text-accent" : "border-line text-muted hover:border-line-strong"
              }`}
            >
              <span aria-hidden="true" className="font-display text-base font-extrabold leading-none">
                {s.letter}
              </span>
              <span aria-hidden="true" className="mt-1 hidden text-[0.7rem] font-semibold leading-tight sm:block">
                {s.name}
              </span>
              {done[i] ? (
                <span aria-hidden="true" className="absolute right-1 top-0.5 text-[0.7rem] font-bold">
                  ✓
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-small font-semibold text-ink">
        Paso {step + 1} de 5: {SMART_STEPS[step].letter} · {SMART_STEPS[step].name}
      </p>
    </div>
  );
}

function Ideas({ label, ideas, onPick }: { label: string; ideas: string[]; onPick: (idea: string) => void }) {
  if (!ideas.length) return null;
  return (
    <div>
      <p className="mb-1.5 text-small text-muted">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {ideas.map((idea) => (
          <button
            key={idea}
            type="button"
            onClick={() => onPick(idea)}
            className="min-h-8 cursor-pointer rounded-full border border-line bg-soft px-3 text-small text-ink hover:border-accent"
          >
            {idea}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * One objective, written the program's SMART way but one clause at a time: the letters show what is written,
 * each clause asks one question, and tapping a suggestion fills it. The deadline (T) comes from the period.
 */
export function ObjectiveCard({
  objective: o,
  areaOptions,
  coachAreas,
  open,
  onOpen,
  onClose,
  onField,
  onDelete,
}: {
  objective: Objetivo;
  areaOptions: string[];
  coachAreas: CoachArea[];
  /** Only one objective is open for editing; the others show a compact summary. */
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onField: ObjectiveField;
  onDelete: (id: string) => void;
}) {
  const [step, setStep] = useState(() => firstOpenStep(o));
  const [confirm, setConfirm] = useState(false);
  const discarded = o.estado === "Descartado";
  const areas = o.variable && !areaOptions.includes(o.variable) ? [o.variable, ...areaOptions] : areaOptions;
  const current = SMART_STEPS[step];
  const next = SMART_STEPS[step + 1];
  const set = (field: keyof Objetivo, immediate = false) => (e: { target: { value: string } }) =>
    onField(o.id, field, e.target.value, immediate);
  const suggest = (field: SmartField) => (idea: string) => onField(o.id, field, addSuggestion(o[field], idea), true);
  const done = smartDone(o);
  const title = o.objetivo || "Objetivo sin redactar";

  if (!open) {
    return (
      <article className={`${panel} ${discarded ? "opacity-60" : ""}`} aria-label={title}>
        <p className={`line-clamp-3 font-medium leading-snug ${o.objetivo ? "text-ink" : "text-muted"}`}>{title}</p>
        {o.variable ? <p className="mt-1 text-small text-muted">{o.variable}</p> : null}
        <div className="mt-3 flex items-center gap-1" aria-hidden="true">
          {SMART_STEPS.map((s, i) => (
            <span
              key={s.letter}
              className={`grid size-6 place-items-center rounded-full font-display text-[0.7rem] font-extrabold ${
                done[i] ? "bg-accent text-accent-ink" : "bg-soft text-muted"
              }`}
            >
              {s.letter}
            </span>
          ))}
        </div>
        <p className="mt-1 text-small text-muted">{done.filter(Boolean).length} de 5 partes escritas</p>
        <div className={`${row} mt-3 justify-between border-t border-line pt-3`}>
          <span className="text-small font-semibold">{discarded ? "Descartado" : o.estado}</span>
          <button type="button" className={`${btn} ${btnSmall}`} onClick={onOpen}>
            Editar
          </button>
        </div>
      </article>
    );
  }

  return (
    <article tabIndex={-1} className={`${panel} outline-none ${discarded ? "opacity-60" : ""}`} aria-label={title}>
      <SmartLetters done={done} step={step} onStep={(i) => withViewTransition(() => setStep(i))} />

      <div className="mt-4 grid gap-3">
        {current.letter === "S" ? (
          <>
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
              {current.question}
              <textarea
                className={`${input} resize-y font-medium leading-normal text-ink`}
                rows={2}
                value={o.objetivo}
                placeholder={`Ej. ${exampleFor(o.variable, coachAreas)}`}
                onChange={set("objetivo")}
              />
            </label>
          </>
        ) : current.letter === "T" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={fieldLabel}>
              {current.question}
              <input className={input} type="date" value={o.plazo} onChange={set("plazo", true)} />
              <span className="font-normal">Se completa solo con el fin de la semana o del mes. Podés cambiarlo.</span>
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
        ) : (
          <>
            <label className={fieldLabel}>
              {current.question}
              <textarea className={`${input} resize-y leading-normal`} rows={2} value={o[current.field]} onChange={set(current.field)} />
            </label>
            <Ideas label="Ideas: tocá una y se escribe arriba. Podés cambiarla." ideas={current.suggestions} onPick={suggest(current.field)} />
          </>
        )}
        {next ? (
          <div className="flex justify-end">
            <button type="button" className={`${btn} ${btnSmall}`} onClick={() => withViewTransition(() => setStep(step + 1))}>
              Siguiente: {next.letter} · {next.name}
            </button>
          </div>
        ) : null}
      </div>

      {discarded ? (
        <p className="mt-4 text-small text-muted">
          Descartado.{" "}
          <button type="button" className="cursor-pointer font-semibold text-accent hover:underline" onClick={() => onField(o.id, "estado", "Pendiente", true)}>
            Retomar
          </button>
        </p>
      ) : (
        <div className="mt-4 grid gap-2 border-t border-line pt-3">
          <StatusControl value={o.estado} onChange={(estado) => onField(o.id, "estado", estado, true)} />
          <Bar pct={STATUS_PCT[o.estado] ?? 0} tone={o.estado === "Hecho" ? "ok" : "accent"} />
        </div>
      )}

      {o.objetivo && !o.plazo ? (
        <div className="mt-3">
          <Notice tone="warn">Falta el plazo: ¿para cuándo lo querés tener?</Notice>
        </div>
      ) : null}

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
            <button type="button" className={`${btnPrimary} ${btnSmall}`} onClick={onClose}>
              Listo
            </button>
          </>
        )}
      </div>
    </article>
  );
}
