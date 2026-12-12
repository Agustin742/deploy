"use client";

import { useState } from "react";
import type { CoachVariable, CoachVariableError, CoachVariablesResult } from "../domain/coach-variables";
import { addCoachVariable, removeCoachVariable } from "../infrastructure/coach-variable-actions";
import { CoachVariablesView } from "./coach-variables-view";

/** The admin Variables tab: the companion's own variables, next to the base ones. */
export function CoachVariablesContainer({ initialVariables }: { initialVariables: CoachVariable[] }) {
  const [variables, setVariables] = useState(initialVariables);
  const [draft, setDraft] = useState("");
  const [example, setExample] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<CoachVariableError | null>(null);

  const run = async (action: () => Promise<CoachVariablesResult>, onSuccess?: () => void) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await action();
      if (result.ok) {
        setVariables(result.variables);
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
    <CoachVariablesView
      variables={variables}
      draft={draft}
      example={example}
      onExampleChange={(value) => {
        setExample(value);
        setError(null);
      }}
      busy={busy}
      error={error}
      onDraftChange={(value) => {
        setDraft(value);
        setError(null);
      }}
      onAdd={() => {
        if (draft.trim())
          void run(
            () => addCoachVariable(draft, example),
            () => {
              setDraft("");
              setExample("");
            },
          );
      }}
      onRemove={(id) => void run(() => removeCoachVariable(id))}
    />
  );
}
