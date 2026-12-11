import { Notice, PageHead } from "@/shared/ui/primitives";
import { btnPrimary, fieldLabel, input, panel, smallMuted } from "@/shared/ui/styles";
import { MAX_SUGGESTION } from "../domain/suggestion";
import type { SuggestionError } from "../infrastructure/suggestion-actions";
import type { MySuggestion } from "../infrastructure/suggestions-repository";

export const SUGGESTION_ERROR_TEXT: Record<SuggestionError, string> = {
  unauthorized: "Tu sesión terminó. Volvé a entrar para enviar la sugerencia.",
  invalid: `Escribí tu sugerencia (hasta ${MAX_SUGGESTION} caracteres).`,
  too_many: "Ya enviaste muchas sugerencias hoy. Probá de nuevo mañana.",
  failed: "No pudimos enviar la sugerencia. Intentá de nuevo.",
};

export interface SuggestionsViewProps {
  draft: string;
  /** Null while loading or when loading failed. */
  mine: MySuggestion[] | null;
  loadFailed: boolean;
  busy: boolean;
  thanked: boolean;
  error: SuggestionError | null;
  onDraft: (text: string) => void;
  onSend: () => void;
}

const dateLabel = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso)).replace(".", "");

export function SuggestionsView({ draft, mine, loadFailed, busy, thanked, error, onDraft, onSend }: SuggestionsViewProps) {
  return (
    <>
      <PageHead title="Sugerencias">Contanos qué te gustaría que tenga la plataforma: la lee el equipo de Deploy.</PageHead>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <form
          className={panel}
          onSubmit={(e) => {
            e.preventDefault();
            onSend();
          }}
        >
          <label className={fieldLabel}>
            ¿Qué te gustaría que tenga Deploy?
            <textarea
              className={`${input} resize-y leading-normal`}
              rows={6}
              maxLength={MAX_SUGGESTION}
              value={draft}
              placeholder="Ej. Poder compartir preguntas de entrevistas con otros miembros"
              onChange={(e) => onDraft(e.target.value)}
            />
          </label>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="submit" className={btnPrimary} disabled={busy || !draft.trim()}>
              Enviar sugerencia
            </button>
            <span className="text-xs text-muted">
              {draft.length}/{MAX_SUGGESTION}
            </span>
          </div>
          <p className="mt-2 text-xs text-muted">Envía tu idea al equipo junto con tu nombre, para que puedan preguntarte más si hace falta.</p>
          <div aria-live="polite" className="mt-3 empty:hidden">
            {thanked ? <Notice tone="info">¡Gracias! Tu sugerencia llegó al equipo.</Notice> : null}
            {error ? <Notice tone="warn">{SUGGESTION_ERROR_TEXT[error]}</Notice> : null}
          </div>
        </form>

        <section className={panel} aria-labelledby="my-suggestions-title">
          <h3 id="my-suggestions-title" className="mb-2 text-base font-bold">
            Lo que ya enviaste
          </h3>
          {loadFailed ? (
            <p className={smallMuted}>No pudimos cargar tus sugerencias.</p>
          ) : mine === null ? (
            <p className={smallMuted}>Cargando…</p>
          ) : mine.length === 0 ? (
            <p className={smallMuted}>Todavía no enviaste sugerencias.</p>
          ) : (
            <ul className="m-0 grid list-none gap-3 p-0">
              {mine.map((s) => (
                <li key={s.id} className="border-t border-line pt-3 first:border-t-0 first:pt-0">
                  <p className="whitespace-pre-line text-small">{s.body}</p>
                  <p className="mt-1 text-caption text-muted">{dateLabel(s.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
