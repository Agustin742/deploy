import { MAX_COACH_VARIABLES, MAX_VARIABLE_NAME, type CoachVariable, type CoachVariableError } from "../domain/coach-variables";
import { VARS } from "../domain/indicators";
import { btnGhost, btnPrimary, btnSmall, fieldLabel, input, panel } from "@/shared/ui/styles";
import { Notice } from "@/shared/ui/primitives";

const ERRORS: Record<CoachVariableError, string> = {
  forbidden: "No tenés permiso para cambiar estas variables.",
  invalid: `Escribí un nombre de hasta ${MAX_VARIABLE_NAME} caracteres.`,
  duplicate: "Esa variable ya existe.",
  too_many: `Llegaste al máximo de ${MAX_COACH_VARIABLES} variables propias.`,
  failed: "No se pudo guardar. Probá de nuevo.",
};

const BASE = VARS.filter((v) => v.t === "actual").map((v) => v.n);

export interface CoachVariablesViewProps {
  variables: CoachVariable[];
  draft: string;
  busy: boolean;
  error: CoachVariableError | null;
  onDraftChange: (value: string) => void;
  onAdd: () => void;
  onRemove: (id: number) => void;
}

/**
 * An objective in the Plan belongs to an area (a variable). Everyone has the base ones; a companion adds
 * areas they work on with their own members.
 */
export function CoachVariablesView({ variables, draft, busy, error, onDraftChange, onAdd, onRemove }: CoachVariablesViewProps) {
  return (
    <>
      <h1 className="mb-1 mt-4 font-display text-xl font-bold">Variables</h1>
      <p className="mb-5 max-w-[68ch] text-small text-muted">
        Cada objetivo SMART del Plan pertenece a un área de la búsqueda: las variables. Todos tienen las variables base. Si trabajás
        otras áreas con tus miembros (por ejemplo, inglés), agregalas acá. Solo las ven tus miembros, como áreas para sus objetivos y en
        su gráfico.
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        <section className={panel} aria-labelledby="coach-vars-own">
          <h2 id="coach-vars-own" className="mb-3 text-base font-bold">
            Tus variables
          </h2>
          {variables.length === 0 ? (
            <p className="mb-3 text-small text-muted">Todavía no agregaste variables propias.</p>
          ) : (
            <ul aria-label="Tus variables" className="m-0 mb-3 list-none divide-y divide-line p-0">
              {variables.map((v) => (
                <li key={v.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0">{v.name}</span>
                  <button
                    type="button"
                    className={`${btnGhost} ${btnSmall}`}
                    aria-label={`Quitar ${v.name}`}
                    disabled={busy}
                    onClick={() => onRemove(v.id)}
                  >
                    Quitar
                  </button>
                </li>
              ))}
            </ul>
          )}
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              onAdd();
            }}
          >
            <label className={`${fieldLabel} min-w-[14rem] flex-1`}>
              Nueva variable
              <input
                className={input}
                value={draft}
                maxLength={MAX_VARIABLE_NAME}
                placeholder="Ej. Inglés para entrevistas"
                onChange={(e) => onDraftChange(e.target.value)}
              />
            </label>
            <button type="submit" className={btnPrimary} disabled={busy || !draft.trim()}>
              Agregar variable
            </button>
          </form>
          {error ? (
            <div className="mt-3">
              <Notice tone="warn">{ERRORS[error]}</Notice>
            </div>
          ) : null}
          <p className="mt-3 text-small text-muted">Si quitás una variable, los objetivos que ya la usan la conservan.</p>
        </section>
        <section className={panel} aria-labelledby="coach-vars-base">
          <h2 id="coach-vars-base" className="mb-3 text-base font-bold">
            Variables base (para todos)
          </h2>
          <ul aria-label="Variables base" className="m-0 list-disc pl-5 text-small">
            {BASE.map((name) => (
              <li key={name} className="py-0.5">
                {name}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
