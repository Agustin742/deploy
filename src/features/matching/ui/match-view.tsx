import { Bar, Chip, EmptyState } from "@/shared/ui/primitives";
import { band, ENG_TXT } from "../domain/engine";
import type { MatchResult } from "@/features/state/domain/types";

const sectionLabel = "mb-2 mt-5 font-semibold";

export interface MatchViewProps {
  /** Null when nothing was calculated yet. */
  match: MatchResult | null;
  /** Called by the "Cargalo acá" link shown when the CV is missing. */
  onGoCv?: () => void;
}

/** Result of the match engine: percentage, components, skills and keywords. Presentational. */
export function MatchView({ match, onGoCv }: MatchViewProps) {
  if (!match) {
    return <EmptyState title="Todavía no hay porcentaje">Pegá el texto de la oferta y el cálculo aparece acá.</EmptyState>;
  }
  if ("err" in match) {
    return match.err === "cv" ? (
      <EmptyState title="Falta tu CV">
        El porcentaje se calcula contra tu CV.{" "}
        <a
          href="#cv"
          className="text-accent"
          onClick={(e) => {
            e.preventDefault();
            onGoCv?.();
          }}
        >
          Cargalo acá
        </a>
        .
      </EmptyState>
    ) : (
      <EmptyState title="Pegá el texto de la oferta">
        Con el link solo no se puede leer la página. Copiá la descripción del puesto en el cuadro de texto y el cálculo se hace solo.
      </EmptyState>
    );
  }

  const [tone, label] = band(match.pct);
  const have = match.hardM.concat(match.softM);
  const missing = match.hardX.concat(match.softX);

  const chips = (title: string, list: readonly string[], chipTone?: "ok" | "bad") =>
    list.length ? (
      <>
        <div className={sectionLabel}>{title}</div>
        <div className="flex flex-wrap gap-1.5">
          {list.map((s) => (
            <Chip key={s} tone={chipTone}>
              {s}
            </Chip>
          ))}
        </div>
      </>
    ) : null;

  return (
    <div>
      <p className="font-display text-[3.25rem] font-extrabold leading-none tracking-[-0.03em] tabular-nums">
        {match.pct}
        <span className="text-[1.75rem]">%</span>
      </p>
      <p className="mt-1 text-[1.0625rem] font-semibold" style={{ color: `var(--${tone})` }}>
        Match {label.toLowerCase()}
      </p>
      {chips("Te falta", missing, "bad")}
      {chips("Ya lo tenés", have, "ok")}
      {chips("Palabras de la oferta que no aparecen en tu CV", match.kwX)}
      <div className={sectionLabel}>De dónde sale el número</div>
      <div className="grid gap-2.5 text-small">
        {match.comps.map((c) => (
          <div key={c.k} className="grid grid-cols-[minmax(0,8.5rem)_1fr_2.75rem] items-center gap-x-3">
            <span>{c.k}</span>
            {c.s === null ? (
              <span className="col-span-2 text-muted">{c.d}</span>
            ) : (
              <>
                <Bar pct={Math.round(c.s * 100)} tone={band(c.s * 100)[0]} />
                <span className="text-right font-mono tabular-nums">{Math.round(c.s * 100)}%</span>
                <span className="col-start-2 text-muted">{c.d}</span>
              </>
            )}
          </div>
        ))}
      </div>
      <p className="mt-4 text-small text-muted">
        Inglés: {match.eng.status.toLowerCase()}
        {match.eng.req ? ` (piden ${ENG_TXT[match.eng.req]})` : ""}. Es una estimación orientativa; la decisión de postularte es tuya.
      </p>
    </div>
  );
}
