"use client";

import { useEffect, useRef, useState } from "react";
import type { TaskError, TaskResult, TaskView } from "../domain/task";
import { completeMyTask, loadMyTasks, reopenMyTask, tickMyTaskStep } from "../infrastructure/member-task-actions";
import { MyTasksView } from "./my-tasks-view";

/**
 * The member's Tareas tab. Loads once; every action answers with the fresh list. `onPendingChange` keeps the
 * tab's badge in step with what the member just did.
 */
export function MyTasksContainer({ onPendingChange }: { onPendingChange?: (count: number) => void } = {}) {
  const [tasks, setTasksState] = useState<TaskView[]>([]);
  const [loading, setLoading] = useState(true);
  const report = useRef(onPendingChange);
  useEffect(() => {
    report.current = onPendingChange;
  });
  const setTasks = (next: TaskView[]) => {
    setTasksState(next);
    report.current?.(next.filter((t) => !t.doneAt).length);
  };
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<TaskError | null>(null);
  const [thanked, setThanked] = useState(false);
  const [showDone, setShowDone] = useState(false);

  useEffect(() => {
    let live = true;
    loadMyTasks()
      .then((result) => {
        if (!live) return;
        if (result.ok) {
          setTasksState(result.tasks);
          report.current?.(result.tasks.filter((t) => !t.doneAt).length);
        } else {
          setError(result.error);
        }
      })
      .catch(() => live && setError("failed"))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, []);

  const run = async (action: () => Promise<TaskResult>, onSuccess?: () => void) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setThanked(false);
    try {
      const result = await action();
      if (result.ok) {
        setTasks(result.tasks);
        onSuccess?.();
      } else {
        setError(result.error);
      }
    } catch {
      setError("failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <MyTasksView
      loading={loading}
      tasks={tasks}
      drafts={drafts}
      busy={busy}
      error={error}
      thanked={thanked}
      showDone={showDone}
      onToggleDone={() => setShowDone((v) => !v)}
      onDraft={(taskId, text) => setDrafts((d) => ({ ...d, [taskId]: text }))}
      onTick={(taskId, stepId, done) => void run(() => tickMyTaskStep(taskId, stepId, done))}
      onComplete={(taskId) => {
        const task = tasks.find((t) => t.id === taskId);
        const deliverable = task?.wantsDeliverable ? (drafts[taskId] ?? task.deliverable) : "";
        void run(
          () => completeMyTask(taskId, deliverable),
          () => setThanked(true),
        );
      }}
      onReopen={(taskId) => void run(() => reopenMyTask(taskId))}
    />
  );
}
