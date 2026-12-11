import { Button, Card, EmptyState, Notice, PageHead } from "@/shared/ui/primitives";
import { input, smallMuted } from "@/shared/ui/styles";
import { TASK_ERROR_TEXT, TASK_LIMITS, type TaskError, type TaskView } from "../domain/task";
import { dayLabel, Deliverable, progressLabel } from "./task-parts";

export interface MyTasksViewProps {
  loading: boolean;
  tasks: TaskView[];
  /** What the member is writing as the deliverable, per task. */
  drafts: Record<number, string>;
  busy: boolean;
  error: TaskError | null;
  /** True right after marking a task done. */
  thanked: boolean;
  showDone: boolean;
  onToggleDone: () => void;
  onDraft: (taskId: number, text: string) => void;
  onTick: (taskId: number, stepId: string, done: boolean) => void;
  onComplete: (taskId: number) => void;
  onReopen: (taskId: number) => void;
}

function PendingTask({ task, draft, busy, onDraft, onTick, onComplete }: { task: TaskView; draft: string } & Pick<MyTasksViewProps, "busy" | "onDraft" | "onTick" | "onComplete">) {
  const titleId = `my-task-${task.id}`;
  const deliverableId = `my-task-${task.id}-deliverable`;
  const ready = !task.wantsDeliverable || draft.trim() !== "";
  return (
    <article aria-labelledby={titleId} className="py-4 first:pt-1 last:pb-1">
      <h3 id={titleId} className="m-0 text-base font-bold">
        {task.title}
      </h3>
      <p className="mt-0.5 text-caption text-muted">Te la dio tu acompañante el {dayLabel(task.createdAt)}</p>
      {task.description ? <p className="mt-2 whitespace-pre-line text-small">{task.description}</p> : null}

      {task.steps.length ? (
        <fieldset className="m-0 mt-3 border-0 p-0">
          <legend className="mb-1 text-caption font-semibold text-muted">{progressLabel(task.steps)}</legend>
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {task.steps.map((step) => (
              <li key={step.id}>
                <label className="flex cursor-pointer items-start gap-2 text-small">
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4 accent-[var(--accent)]"
                    checked={step.done}
                    disabled={busy}
                    onChange={(e) => onTick(task.id, step.id, e.target.checked)}
                  />
                  <span className={step.done ? "text-muted line-through" : ""}>{step.text}</span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      ) : null}

      <form
        className="mt-3 flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) onComplete(task.id);
        }}
      >
        {task.wantsDeliverable ? (
          <>
            <label htmlFor={deliverableId} className="text-small font-medium text-muted">
              Tu entregable (un texto o un link)
            </label>
            <textarea
              id={deliverableId}
              className={`${input} resize-y leading-normal`}
              rows={2}
              maxLength={TASK_LIMITS.deliverable}
              value={draft}
              placeholder="Pegá el link o contá cómo te fue"
              onChange={(e) => onDraft(task.id, e.target.value)}
            />
          </>
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" size="sm" variant="primary" busy={busy} disabled={!ready}>
            {task.wantsDeliverable ? "Enviar entregable y marcar como hecha" : "Marcar como hecha"}
          </Button>
          <span className="text-caption text-muted">Tu acompañante ve lo que tildás y lo que enviás.</span>
        </div>
      </form>
    </article>
  );
}

/** The member's Tareas tab: what their companion asked them to do, pending first, then the finished ones. */
export function MyTasksView({ loading, tasks, drafts, busy, error, thanked, showDone, onToggleDone, onDraft, onTick, onComplete, onReopen }: MyTasksViewProps) {
  const pending = tasks.filter((t) => !t.doneAt);
  const done = tasks.filter((t) => t.doneAt);
  return (
    <>
      <PageHead title="Tareas">Lo que te pidió tu acompañante. Tildá los pasos a medida que avanzás: tu acompañante ve tu progreso.</PageHead>

      <div aria-live="polite" className="empty:hidden">
        {thanked ? <Notice tone="info">¡Listo! Tu acompañante ya lo puede ver.</Notice> : null}
        {error ? <Notice tone="warn">{TASK_ERROR_TEXT[error]}</Notice> : null}
      </div>

      {loading ? (
        <p className={smallMuted}>Cargando…</p>
      ) : tasks.length === 0 ? (
        <EmptyState title="Todavía no tenés tareas">Cuando tu acompañante te dé una tarea, aparece acá y te avisamos por email.</EmptyState>
      ) : (
        <>
          {pending.length ? (
            <Card level="standard" className="mb-6 !py-1">
              <div className="divide-y divide-line">
                {pending.map((task) => (
                  <PendingTask key={task.id} task={task} draft={drafts[task.id] ?? task.deliverable} busy={busy} onDraft={onDraft} onTick={onTick} onComplete={onComplete} />
                ))}
              </div>
            </Card>
          ) : (
            <p className="mb-6 text-small text-muted">Hiciste todas tus tareas.</p>
          )}

          {done.length ? (
            <section aria-labelledby="done-tasks-title">
              <h3 id="done-tasks-title" className="sr-only">
                Tareas hechas
              </h3>
              <button
                type="button"
                className="cursor-pointer rounded-control text-small font-semibold text-accent underline-offset-4 hover:underline"
                aria-expanded={showDone}
                onClick={onToggleDone}
              >
                {showDone ? "Ocultar tareas hechas" : `Ver tareas hechas (${done.length})`}
              </button>
              {showDone ? (
                <ul className="m-0 mt-2 flex list-none flex-col gap-2 p-0">
                  {done.map((task) => (
                    <li key={task.id} className="flex flex-wrap items-start justify-between gap-2 text-small">
                      <div className="min-w-0">
                        <span className="font-semibold">{task.title}</span>
                        <span className="text-muted"> · hecha el {dayLabel(task.doneAt!)}</span>
                        {task.deliverable.trim() ? (
                          <div className="mt-0.5">
                            <Deliverable text={task.deliverable} />
                          </div>
                        ) : null}
                      </div>
                      <Button size="sm" variant="ghost" disabled={busy} aria-label={`Reabrir “${task.title}”`} onClick={() => onReopen(task.id)}>
                        Reabrir
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ) : null}
        </>
      )}
    </>
  );
}
