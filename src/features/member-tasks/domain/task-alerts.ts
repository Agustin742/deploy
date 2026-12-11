/** A pending task this many days without changes (no tick, no edit) counts as stalled. */
export const STALL_DAYS = 5;

const DAY_MS = 86_400_000;

export interface PendingTask {
  id: number;
  title: string;
  /** Last change: the member ticking a step, or the companion editing it. */
  updatedAt: Date;
}

export interface TaskAlert {
  taskId: number;
  title: string;
  /** Days without changes when stalled; null while it is moving. */
  stalledDays: number | null;
  /**
   * What the daily email remembers to tell each thing once: `task:<id>` for the task itself, plus one key
   * per stall (the day it last moved), so a stall is told once and moving again is not news.
   */
  keys: string[];
}

/** The member's pending tasks as daily-email items. */
export function taskAlerts(tasks: readonly PendingTask[], now: Date): TaskAlert[] {
  return tasks.map((t) => {
    const days = Math.floor((now.getTime() - t.updatedAt.getTime()) / DAY_MS);
    const stalled = days >= STALL_DAYS;
    const keys = [`task:${t.id}`];
    if (stalled) keys.push(`task:${t.id}:stalled:${t.updatedAt.toISOString().slice(0, 10)}`);
    return { taskId: t.id, title: t.title, stalledDays: stalled ? days : null, keys };
  });
}
