"use client";

import { useRef, useState } from "react";
import type { TaskError, TaskInput, TaskResult, TaskView } from "../domain/task";
import { createMemberTask, deleteMemberTask, updateMemberTask } from "../infrastructure/staff-task-actions";
import { StaffTasksView, type TaskDraft } from "./staff-tasks-view";

export interface StaffTasksContainerProps {
  memberId: string;
  /** Name (or email) used in the copy: "Ana hizo este paso". */
  memberName: string;
  initialTasks: TaskView[];
  /** Opens the new-task form at once, when the companion came from the Tareas list to give one. */
  startNew?: boolean;
}

const emptyDraft = (): TaskDraft => ({ taskId: null, title: "", description: "", wantsDeliverable: false, steps: [] });

const toInput = (draft: TaskDraft): TaskInput => ({
  title: draft.title,
  description: draft.description,
  wantsDeliverable: draft.wantsDeliverable,
  steps: draft.steps.map((s) => (s.id === undefined ? { text: s.text } : { id: s.id, text: s.text })),
});

export function StaffTasksContainer({ memberId, memberName, initialTasks, startNew = false }: StaffTasksContainerProps) {
  const [tasks, setTasks] = useState(initialTasks);
  const [draft, setDraft] = useState<TaskDraft | null>(startNew ? emptyDraft() : null);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<TaskError | null>(null);
  // Form rows need stable keys, including steps that have no id yet.
  const nextKey = useRef(0);
  const key = () => `k${++nextKey.current}`;

  const run = async (action: () => Promise<TaskResult>, onSuccess?: () => void) => {
    if (busy) return;
    setBusy(true);
    setError(null);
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
    <StaffTasksView
      memberName={memberName}
      tasks={tasks}
      draft={draft}
      confirmDelete={confirmDelete}
      busy={busy}
      error={error}
      onNew={() => {
        setError(null);
        setConfirmDelete(null);
        setDraft(emptyDraft());
      }}
      onEdit={(task) => {
        setError(null);
        setConfirmDelete(null);
        setDraft({
          taskId: task.id,
          title: task.title,
          description: task.description,
          wantsDeliverable: task.wantsDeliverable,
          steps: task.steps.map((s) => ({ key: key(), id: s.id, text: s.text })),
        });
      }}
      onDraftChange={setDraft}
      onAddStep={() => setDraft((d) => (d ? { ...d, steps: [...d.steps, { key: key(), text: "" }] } : d))}
      onCancel={() => {
        setDraft(null);
        setError(null);
      }}
      onSave={() => {
        if (!draft) return;
        const input = toInput(draft);
        void run(() => (draft.taskId === null ? createMemberTask(memberId, input) : updateMemberTask(draft.taskId, input)), () => setDraft(null));
      }}
      onAskDelete={setConfirmDelete}
      onDelete={(id) => void run(() => deleteMemberTask(id), () => setConfirmDelete(null))}
    />
  );
}
