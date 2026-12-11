/**
 * A task the member's companion (their admin, or the owner) gives them: what to do, whether they must
 * send something back (a text or a link), and an optional checklist only the member ticks.
 */
export interface TaskStep {
  id: string;
  text: string;
  done: boolean;
}

export interface TaskView {
  id: number;
  title: string;
  description: string;
  wantsDeliverable: boolean;
  steps: TaskStep[];
  /** What the member sent; '' until then. */
  deliverable: string;
  /** When the member marked it done; null while pending. */
  doneAt: string | null;
  createdAt: string;
  authorEmail: string;
}

/** What the companion writes; a step keeps its `id` when it already existed. */
export interface TaskInput {
  title: string;
  description: string;
  wantsDeliverable: boolean;
  steps: Array<{ id?: string; text: string }>;
}

export const TASK_LIMITS = { title: 120, description: 2000, step: 200, deliverable: 2000 } as const;
export const MAX_STEPS = 20;

export type TaskError = "forbidden" | "not_found" | "invalid_title" | "invalid_description" | "invalid_steps" | "missing_deliverable" | "failed";
export type TaskResult = { ok: true; tasks: TaskView[] } | { ok: false; error: TaskError };

export const TASK_ERROR_TEXT: Record<TaskError, string> = {
  forbidden: "No tenés permiso para hacer eso.",
  not_found: "Esa tarea ya no existe.",
  invalid_title: `Poné un título de hasta ${TASK_LIMITS.title} caracteres.`,
  invalid_description: `La descripción puede tener hasta ${TASK_LIMITS.description} caracteres.`,
  invalid_steps: `El checklist admite hasta ${MAX_STEPS} pasos de hasta ${TASK_LIMITS.step} caracteres.`,
  missing_deliverable: `Esta tarea pide un entregable: escribí un texto o pegá un link (hasta ${TASK_LIMITS.deliverable} caracteres).`,
  failed: "No pudimos guardar el cambio. Intentá de nuevo.",
};

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/** The cleaned input, or which field is wrong. Server actions get anything, so every field is checked. */
export function validateTaskInput(raw: unknown): TaskInput | "invalid_title" | "invalid_description" | "invalid_steps" {
  if (!isRecord(raw) || typeof raw.title !== "string" || typeof raw.description !== "string" || typeof raw.wantsDeliverable !== "boolean") {
    return "invalid_title";
  }
  const title = raw.title.trim();
  if (!title || title.length > TASK_LIMITS.title) return "invalid_title";
  const description = raw.description.trim();
  if (description.length > TASK_LIMITS.description) return "invalid_description";
  if (!Array.isArray(raw.steps)) return "invalid_steps";
  const steps: TaskInput["steps"] = [];
  for (const step of raw.steps) {
    if (!isRecord(step) || typeof step.text !== "string" || (step.id !== undefined && typeof step.id !== "string")) return "invalid_steps";
    const text = step.text.trim();
    if (!text) continue;
    if (text.length > TASK_LIMITS.step) return "invalid_steps";
    steps.push(step.id === undefined ? { text } : { id: step.id, text });
  }
  if (steps.length > MAX_STEPS) return "invalid_steps";
  return { title, description, wantsDeliverable: raw.wantsDeliverable, steps };
}

/** The checklist after an edit: steps that stay keep their tick, unknown ids count as new steps. */
export function mergeSteps(previous: readonly TaskStep[], next: TaskInput["steps"], newId: () => string): TaskStep[] {
  const byId = new Map(previous.map((s) => [s.id, s]));
  return next.map((step) => {
    const kept = step.id === undefined ? undefined : byId.get(step.id);
    return kept ? { id: kept.id, text: step.text, done: kept.done } : { id: newId(), text: step.text, done: false };
  });
}

/** The stored checklist (JSON); anything malformed is skipped rather than breaking the page. */
export function parseSteps(raw: string): TaskStep[] {
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value.flatMap((s) =>
      isRecord(s) && typeof s.id === "string" && typeof s.text === "string" && typeof s.done === "boolean" ? [{ id: s.id, text: s.text, done: s.done }] : [],
    );
  } catch {
    return [];
  }
}

/** The checklist with one step ticked or unticked; null when the step is not in it. */
export function tickStep(steps: readonly TaskStep[], stepId: string, done: boolean): TaskStep[] | null {
  if (!steps.some((s) => s.id === stepId)) return null;
  return steps.map((s) => (s.id === stepId ? { ...s, done } : s));
}

/**
 * What to save as the deliverable when the member marks the task done: the trimmed text or link when the
 * task asks for one (required then), '' when it does not.
 */
export function validateDeliverable(raw: unknown, wanted: boolean): string | "missing_deliverable" {
  if (!wanted) return "";
  if (typeof raw !== "string") return "missing_deliverable";
  const text = raw.trim();
  return text && text.length <= TASK_LIMITS.deliverable ? text : "missing_deliverable";
}
