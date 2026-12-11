"use client";

import { useEffect, useState } from "react";
import type { TaskError, TaskResult, TaskView } from "../domain/task";
import { completeMyTask, loadMyTasks, reopenMyTask, tickMyTaskStep } from "../infrastructure/member-task-actions";
import { MyTasksView } from "./my-tasks-view";

/** The member's tasks on Resumen. Loads once; every action answers with the fresh list. */
export function MyTasksContainer() {
  const [tasks, setTasks] = useState<TaskView[]>([]);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<TaskError | null>(null);
  const [thanked, setThanked] = useState(false);
  const [showDone, setShowDone] = useState(false);

  useEffect(() => {
    let live = true;
    // A failed load leaves the card hidden: Resumen still works without it.
    loadMyTasks()
      .then((result) => {
        if (live && result.ok) setTasks(result.tasks);
      })
      .catch(() => undefined);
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
