import { MAX_COACH_VARIABLES, MAX_EXAMPLE, MAX_VARIABLE_NAME, type CoachVariable, type CoachVariableError } from "../domain/coach-variables";
import { VARS } from "../domain/indicators";
import { btnGhost, btnPrimary, btnSmall, fieldLabel, input, panel } from "@/shared/ui/styles";
import { Notice } from "@/shared/ui/primitives";

const ERRORS: Record<CoachVariableError, string> = {
  forbidden: "No tenés permiso para cambiar estas variables.",
  invalid: `Escribí un nombre de hasta ${MAX_VARIABLE_NAME} caracteres y un ejemplo de hasta ${MAX_EXAMPLE}.`,
  duplicate: "Esa variable ya existe.",
  too_many: `Llegaste al máximo de ${MAX_COACH_VARIABLES} variables propias.`,
  failed: "No se pudo guardar. Probá de nuevo.",
};

const BASE = VARS.filter((v) => v.t === "actual").map((v) => v.n);

export interface CoachVariablesViewProps {
  variables: CoachVariable[];
  draft: string;
  example: string;
  busy: boolean;
  error: CoachVariableError | null;
  onDraftChange: (value: string) => void;
  onExampleChange: (value: string) => void;
  onAdd: () => void;
  onRemove: (id: number) => void;
}

/**
 * An objective in the Plan belongs to an area (a variable). Everyone has the base ones; a companion adds
 * areas they work on with their own members.
 */
export function CoachVariablesView({
  variables,
  draft,
  example,
  busy,
  error,
  onDraftChange,
  onExampleChange,
  onAdd,
  onRemove,
}: CoachVariablesViewProps) {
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
                  <span className="min-w-0">
                    <span className="block">{v.name}</span>
                    {v.example ? <span className="block text-small text-muted">Ej. {v.example}</span> : null}
                  </span>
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
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              onAdd();
            }}
          >
            <label className={fieldLabel}>
              Nueva variable
              <input
                className={input}
                value={draft}
                maxLength={MAX_VARIABLE_NAME}
                placeholder="Ej. Inglés para entrevistas"
                onChange={(e) => onDraftChange(e.target.value)}
              />
            </label>
            <div className="grid gap-1">
              <label className={fieldLabel}>
                Objetivo de ejemplo (opcional)
                <input
                  className={input}
                  value={example}
                  maxLength={MAX_EXAMPLE}
                  aria-describedby="coach-example-hint"
                  placeholder="Ej. Practicar 20 minutos de conversación por día"
                  onChange={(e) => onExampleChange(e.target.value)}
                />
              </label>
              <p id="coach-example-hint" className="text-small text-muted">
                Tus miembros lo ven como ejemplo al escribir un objetivo de esta área.
              </p>
            </div>
            <div>
              <button type="submit" className={btnPrimary} disabled={busy || !draft.trim()}>
                Agregar variable
              </button>
            </div>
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
