import { Button, Chip, Notice } from "@/shared/ui/primitives";
import { input, smallMuted } from "@/shared/ui/styles";
import { MAX_STEPS, TASK_ERROR_TEXT, TASK_LIMITS, type TaskError, type TaskView } from "../domain/task";
import { dayLabel, Deliverable, progressLabel } from "./task-parts";

/** The form while creating (`taskId` null) or editing a task. Steps keep their id so their ticks survive. */
export interface TaskDraft {
  taskId: number | null;
  title: string;
  description: string;
  wantsDeliverable: boolean;
  steps: Array<{ key: string; id?: string; text: string }>;
}

export interface StaffTasksViewProps {
  memberName: string;
  tasks: TaskView[];
  draft: TaskDraft | null;
  /** Task waiting for the delete confirmation. */
  confirmDelete: number | null;
  busy: boolean;
  error: TaskError | null;
  onNew: () => void;
  onEdit: (task: TaskView) => void;
  onDraftChange: (draft: TaskDraft) => void;
  onAddStep: () => void;
  onSave: () => void;
  onCancel: () => void;
  onAskDelete: (id: number | null) => void;
  onDelete: (id: number) => void;
}

function TaskForm({ draft, busy, onDraftChange, onAddStep, onSave, onCancel }: Pick<StaffTasksViewProps, "busy" | "onDraftChange" | "onAddStep" | "onSave" | "onCancel"> & { draft: TaskDraft }) {
  const set = (patch: Partial<TaskDraft>) => onDraftChange({ ...draft, ...patch });
  return (
    <form
      className="mb-4 flex flex-col gap-3 rounded-card border border-line-strong p-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        onSave();
      }}
    >
      <label className="flex flex-col gap-1 text-small font-medium text-muted">
        Título
        <input className={input} maxLength={TASK_LIMITS.title} value={draft.title} placeholder="Ej. Hablar con 5 personas de tu red" onChange={(e) => set({ title: e.target.value })} />
      </label>
      <label className="flex flex-col gap-1 text-small font-medium text-muted">
        Descripción
        <textarea
          className={`${input} resize-y leading-normal`}
          rows={3}
          maxLength={TASK_LIMITS.description}
          value={draft.description}
          placeholder="Qué tiene que hacer y para qué"
          onChange={(e) => set({ description: e.target.value })}
        />
      </label>
      <label className="flex cursor-pointer items-start gap-2 text-small">
        <input type="checkbox" className="mt-0.5 size-4 accent-[var(--accent)]" checked={draft.wantsDeliverable} onChange={(e) => set({ wantsDeliverable: e.target.checked })} />
        <span>
          Pide un entregable <span className="text-muted">(el miembro te manda un texto o un link al terminar)</span>
        </span>
      </label>
      <fieldset className="m-0 border-0 p-0">
        <legend className="mb-1.5 text-small font-medium text-muted">Checklist (opcional, lo tilda el miembro)</legend>
        <ol className="m-0 flex list-none flex-col gap-2 p-0">
          {draft.steps.map((step, i) => (
            <li key={step.key} className="flex items-center gap-2">
              <input
                className={`${input} min-w-0 flex-1`}
                aria-label={`Paso ${i + 1}`}
                maxLength={TASK_LIMITS.step}
                value={step.text}
                onChange={(e) => set({ steps: draft.steps.map((s) => (s.key === step.key ? { ...s, text: e.target.value } : s)) })}
              />
              <Button size="sm" variant="ghost" aria-label={`Quitar el paso ${i + 1}`} onClick={() => set({ steps: draft.steps.filter((s) => s.key !== step.key) })}>
                Quitar
              </Button>
            </li>
          ))}
        </ol>
        {draft.steps.length < MAX_STEPS ? (
          <Button size="sm" variant="ghost" className="mt-2" aria-label="Agregar paso al checklist" onClick={onAddStep}>
            + Agregar paso
          </Button>
        ) : null}
      </fieldset>
      <div className="flex flex-wrap justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" size="sm" variant="primary" busy={busy} disabled={!draft.title.trim()}>
          {draft.taskId === null ? "Crear tarea" : "Guardar cambios"}
        </Button>
      </div>
    </form>
  );
}

function TaskCard({ task, memberName, confirming, busy, onEdit, onAskDelete, onDelete }: { task: TaskView; memberName: string; confirming: boolean } & Pick<StaffTasksViewProps, "busy" | "onEdit" | "onAskDelete" | "onDelete">) {
  const titleId = `task-${task.id}-title`;
  return (
    <article aria-labelledby={titleId} className="rounded-card border border-line p-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 id={titleId} className="m-0 text-base font-bold">
          {task.title}
        </h3>
        {task.doneAt ? <Chip tone="ok">Hecha el {dayLabel(task.doneAt)}</Chip> : <Chip tone="info">Pendiente</Chip>}
      </div>
      <p className="mt-0.5 text-caption text-muted">Creada el {dayLabel(task.createdAt)}</p>
      {task.description ? <p className="mt-2 whitespace-pre-line text-small">{task.description}</p> : null}

      {task.steps.length ? (
        <div className="mt-3">
          <p className="mb-1 text-caption font-semibold text-muted">{progressLabel(task.steps)}</p>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {task.steps.map((step) => (
              <li key={step.id} className="flex items-start gap-2 text-small">
                <span
                  aria-hidden="true"
                  className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded-full text-[10px] font-bold ${step.done ? "bg-ok/15 text-ok" : "border border-line-strong"}`}
                >
                  {step.done ? "✓" : ""}
                </span>
                <span className={step.done ? "text-muted line-through" : ""}>{step.text}</span>
                <span className="sr-only">{step.done ? `${memberName} hizo este paso` : "Paso sin hacer"}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {task.wantsDeliverable ? (
        <div className="mt-3 text-small">
          <span className="font-semibold">Entregable: </span>
          {task.deliverable.trim() ? <Deliverable text={task.deliverable} /> : <span className="text-muted">{memberName} todavía no envió el entregable.</span>}
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-line pt-2.5">
        {confirming ? (
          <>
            <span className="mr-auto text-small">¿Borrar esta tarea? {memberName} deja de verla.</span>
            <Button size="sm" variant="ghost" onClick={() => onAskDelete(null)}>
              Cancelar
            </Button>
            <Button size="sm" variant="danger" busy={busy} aria-label="Sí, borrar la tarea" onClick={() => onDelete(task.id)}>
              Sí, borrar
            </Button>
          </>
        ) : (
          <>
            <Button size="sm" variant="ghost" onClick={() => onEdit(task)}>
              Editar tarea
            </Button>
            <Button size="sm" variant="ghost" onClick={() => onAskDelete(task.id)}>
              Borrar tarea
            </Button>
          </>
        )}
      </div>
    </article>
  );
}

/** The companion's view of a member's tasks: create, edit and delete them, and see the member's progress. */
export function StaffTasksView(props: StaffTasksViewProps) {
  const { memberName, tasks, draft, confirmDelete, busy, error, onNew, onEdit, onAskDelete, onDelete } = props;
  const pending = tasks.filter((t) => !t.doneAt).length;
  return (
    <section id="tareas" className="mb-6 scroll-mt-4 rounded-card border border-line bg-surface px-4 py-3" aria-labelledby="member-tasks">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <h2 id="member-tasks" className="m-0 font-display text-base font-bold">
            Tareas
          </h2>
          <p className={`${smallMuted} m-0`}>{tasks.length ? `${pending} pendientes · ${tasks.length - pending} hechas` : "Las tareas que le des aparecen en su app."}</p>
        </div>
        {draft ? null : (
          <Button size="sm" variant="secondary" onClick={onNew}>
            Nueva tarea para {memberName}
          </Button>
        )}
      </div>

      {error ? <Notice tone="warn">{TASK_ERROR_TEXT[error]}</Notice> : null}
      {draft ? <TaskForm {...props} draft={draft} /> : null}

      {tasks.length === 0 ? (
        draft ? null : <p className={smallMuted}>{memberName} no tiene tareas todavía.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              memberName={memberName}
              confirming={confirmDelete === task.id}
              busy={busy}
              onEdit={onEdit}
              onAskDelete={onAskDelete}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </section>
  );
}
