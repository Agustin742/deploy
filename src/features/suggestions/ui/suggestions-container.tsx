"use client";

import { useEffect, useState } from "react";
import { loadMySuggestions, sendSuggestion, type SuggestionError } from "../infrastructure/suggestion-actions";
import type { MySuggestion } from "../infrastructure/suggestions-repository";
import { SuggestionsView } from "./suggestions-view";

/** The member's Sugerencias tab: a box to send ideas to the staff and the list of what they sent. */
export function SuggestionsContainer() {
  const [draft, setDraft] = useState("");
  const [mine, setMine] = useState<MySuggestion[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [thanked, setThanked] = useState(false);
  const [error, setError] = useState<SuggestionError | null>(null);

  useEffect(() => {
    let live = true;
    loadMySuggestions()
      .then((result) => {
        if (!live) return;
        if (result.ok) setMine(result.mine);
        else setLoadFailed(true);
      })
      .catch(() => live && setLoadFailed(true));
    return () => {
      live = false;
    };
  }, []);

  const send = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setThanked(false);
    try {
      const result = await sendSuggestion(draft);
      if (result.ok) {
        setMine(result.mine);
        setLoadFailed(false);
        setDraft("");
        setThanked(true);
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
    <SuggestionsView
      draft={draft}
      mine={mine}
      loadFailed={loadFailed}
      busy={busy}
      thanked={thanked}
      error={error}
      onDraft={(text) => {
        setDraft(text);
        setThanked(false);
      }}
      onSend={() => void send()}
    />
  );
}
