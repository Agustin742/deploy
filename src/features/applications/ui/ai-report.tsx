"use client";

import { useEffect, useRef } from "react";
import type { Application } from "@/features/state/domain/types";
import { Notice } from "@/shared/ui/primitives";
import { btn, btnPrimary, input, row } from "@/shared/ui/styles";
import { ReportView } from "./report-view";

export interface AiReportProps {
  app: Application;
  /** The AI module is on: reports can be marked as reviewed. */
  iaModule: boolean;
  /** The "before sharing with an AI" notice is showing. */
  asking: boolean;
  shareName: boolean;
  /** Text to copy by hand when the clipboard is not available. */
  fallbackText: string | null;
  onField: (path: string, value: string | boolean, immediate?: boolean) => void;
  onRecalc: () => void;
  onCopyPrompt: () => void;
  onAiGo: () => void;
  onAiNo: () => void;
  onCopyReport: () => void;
}

/** The deeper analysis: a prompt to paste in an AI, and the report saved from it. */
export function AiReport({ app: a, ...p }: AiReportProps) {
  const fallbackRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (p.fallbackText !== null) fallbackRef.current?.select();
  }, [p.fallbackText]);

  return (
    <div className="grid gap-3 border-t border-line pt-5">
      <h4 className="text-[1.0625rem] font-bold">¿Querés un análisis más profundo?</h4>
      <p className="text-muted">Copiá un texto listo para pegar en la IA que uses. Te devuelve un informe con recomendaciones.</p>
      <div className={row}>
        <button type="button" className={btn} onClick={p.onCopyPrompt}>
          Copiar texto para la IA
        </button>
        {a.report ? (
          <button type="button" className={btn} onClick={p.onCopyReport}>
            Copiar informe
          </button>
        ) : null}
      </div>
      {p.asking ? (
        <Notice tone="warn">
          <b>Antes de compartir con una IA</b>
          <br />
          Se va a copiar esto: el texto de tu CV (sin emails ni teléfonos detectados), tu titular, años de experiencia, inglés, skills adicionales y la
          descripción de esta oferta{p.shareName ? ", y tu nombre" : ". Tu nombre no se incluye"}. Revisá tu CV por datos que prefieras no compartir
          (dirección, documentos, etc.). La IA sugiere; la decisión es tuya.
          <div className={`${row} mt-2.5`}>
            <button type="button" className={btnPrimary} onClick={p.onAiGo}>
              Entiendo, copiar
            </button>
            <button type="button" className={btn} onClick={p.onAiNo}>
              Cancelar
            </button>
          </div>
        </Notice>
      ) : null}
      {p.fallbackText !== null ? (
        <textarea ref={fallbackRef} className={`${input} font-mono`} rows={6} readOnly value={p.fallbackText} aria-label="Texto para copiar" />
      ) : null}
      {a.report ? (
        <>
          <ReportView source={a.report} />
          <p className="text-small text-muted">La IA sugiere; vos decidís. Verificá el informe antes de usarlo: puede contener errores o datos inventados.</p>
          {p.iaModule ? (
            <>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={a.revisado} onChange={(e) => p.onField("revisado", e.target.checked, true)} />
                Revisé el informe contra mi CV y la oferta; la decisión es mía
              </label>
              <label className="block font-semibold">
                Qué corregí o descarté
                <textarea
                  className={`${input} mt-1.5 resize-y font-normal leading-normal`}
                  rows={2}
                  value={a.hallazgos}
                  onChange={(e) => p.onField("hallazgos", e.target.value, false)}
                />
              </label>
            </>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
