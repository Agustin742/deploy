import { Button, Chip, Notice } from "@/shared/ui/primitives";
import { input, smallMuted } from "@/shared/ui/styles";
import { NOTE_ERROR_TEXT, NOTE_MAX_LENGTH, type NoteError, type NoteView } from "../domain/note";

export interface MemberNotesViewProps {
  notes: NoteView[];
  draft: string;
  contact: boolean;
  busy: boolean;
  error: NoteError | null;
  /** Closed, the panel is one line: a summary and the buttons that open it. */
  expanded: boolean;
  onExpandedChange: (value: boolean) => void;
  /** Opens the panel with the cursor in the new note. */
  onCompose: () => void;
  /** Whether the new note takes focus when it appears (opened with "Agregar nota"). */
  focusDraft: boolean;
  onDraftChange: (value: string) => void;
  onContactChange: (value: boolean) => void;
  onSave: () => void;
  onDelete: (id: number) => void;
}

/**
 * DD/MM/AA HH:MM in Argentina's time zone. Fixed on purpose: the server renders this first, and a
 * zone that depends on the machine would differ between the server and the browser.
 */
const WHEN = new Intl.DateTimeFormat("es-AR", {
  day: "2-digit",
  month: "2-digit",
  year: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "America/Argentina/Buenos_Aires",
});

const whenLabel = (isoValue: string) => WHEN.format(new Date(isoValue)).replace(",", "");
const dayLabel = (isoValue: string) => whenLabel(isoValue).slice(0, 8);

/** "2 notas · último contacto 08/12/26", or what is missing. */
function summary(notes: NoteView[]): string {
  if (!notes.length) return "Sin notas todavía";
  const count = notes.length === 1 ? "1 nota" : `${notes.length} notas`;
  const contact = notes.find((n) => n.kind === "contact");
  return `${count} · ${contact ? `último contacto ${dayLabel(contact.createdAt)}` : "sin contactos registrados"}`;
}

export function MemberNotesView({
  notes,
  draft,
  contact,
  busy,
  error,
  expanded,
  onExpandedChange,
  onCompose,
  focusDraft,
  onDraftChange,
  onContactChange,
  onSave,
  onDelete,
}: MemberNotesViewProps) {
  const canSave = !busy && (draft.trim() !== "" || contact);
  return (
    <section className="mb-6 rounded-card border border-line bg-surface px-4 py-2.5" aria-labelledby="member-notes">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <h2 id="member-notes" className="m-0 font-display text-base font-bold">
            Seguimiento
          </h2>
          <p className={`${smallMuted} m-0`}>{summary(notes)}</p>
        </div>
        <div className="flex items-center gap-1.5">
          {notes.length ? (
            <Button
              variant="ghost"
              size="sm"
              aria-expanded={expanded}
              aria-controls="member-notes-body"
              onClick={() => onExpandedChange(!expanded)}
            >
              {expanded ? "Ocultar" : "Ver notas"}
            </Button>
          ) : null}
          {expanded ? null : (
            <Button variant="secondary" size="sm" onClick={onCompose}>
              Agregar nota
            </Button>
          )}
        </div>
      </div>

      {expanded ? (
        <div id="member-notes-body" className="mt-3 border-t border-line pt-3.5">
          <p className={`${smallMuted} mb-3`}>Notas privadas del equipo: el postulante nunca las ve.</p>

          <form
            className="mb-5 flex flex-col gap-2.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (canSave) onSave();
            }}
          >
            <label htmlFor="member-note-draft" className="text-small font-medium text-muted">
              Nueva nota
            </label>
            <textarea
              id="member-note-draft"
              autoFocus={focusDraft}
              className={`${input} resize-y leading-normal`}
              rows={3}
              maxLength={NOTE_MAX_LENGTH}
              value={draft}
              placeholder="Cómo viene, qué hablaron, próximos pasos…"
              onChange={(e) => onDraftChange(e.target.value)}
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-x-2 text-small">
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    className="size-4 accent-[var(--accent)]"
                    checked={contact}
                    aria-describedby="member-note-contact-hint"
                    onChange={(e) => onContactChange(e.target.checked)}
                  />
                  Lo contacté
                </label>
                <span id="member-note-contact-hint" className="text-muted">
                  Lo saca de “Para contactar” por 7 días.
                </span>
              </div>
              <Button type="submit" variant="primary" size="sm" busy={busy} disabled={!canSave}>
                Guardar
              </Button>
            </div>
          </form>

          {error ? <Notice tone="warn">{NOTE_ERROR_TEXT[error]}</Notice> : null}

          {notes.length ? (
            <ul className="m-0 flex list-none flex-col p-0">
              {notes.map((n) => (
                <li key={n.id} className="flex items-start justify-between gap-3 border-t border-line py-3.5">
                  <div className="min-w-0">
                    <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-muted">
                      {n.kind === "contact" ? <Chip tone="ok">Contacto</Chip> : null}
                      {n.kind === "help" ? <Chip tone="warn">Pidió ayuda</Chip> : null}
                      <span>
                        {n.authorName || n.authorEmail} · {whenLabel(n.createdAt)}
                      </span>
                    </p>
                    {n.body ? <p className="m-0 mt-1.5 whitespace-pre-wrap break-words text-small">{n.body}</p> : null}
                  </div>
                  {n.canDelete ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      aria-label={`Borrar nota del ${whenLabel(n.createdAt)}`}
                      onClick={() => onDelete(n.id)}
                    >
                      Borrar
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-xl border border-dashed border-line px-5 py-6 text-center text-small text-muted">
              <b className="mb-1 block font-semibold text-ink">Todavía no hay notas</b>
              Anotá cómo viene y marcá cada vez que lo contactes.
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
