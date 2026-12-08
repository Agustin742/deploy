"use client";

import { useState } from "react";
import type { NoteError, NoteResult, NoteView } from "../domain/note";
import { addMemberNote, deleteMemberNote } from "../infrastructure/note-actions";
import { MemberNotesView } from "./member-notes-view";

export interface MemberNotesContainerProps {
  memberId: string;
  initialNotes: NoteView[];
}

export function MemberNotesContainer({ memberId, initialNotes }: MemberNotesContainerProps) {
  const [notes, setNotes] = useState(initialNotes);
  const [draft, setDraft] = useState("");
  const [contact, setContact] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<NoteError | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [focusDraft, setFocusDraft] = useState(false);

  const run = async (action: () => Promise<NoteResult>, onSuccess?: () => void) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await action();
      if (result.ok) {
        setNotes(result.notes);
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
    <MemberNotesView
      notes={notes}
      draft={draft}
      contact={contact}
      busy={busy}
      error={error}
      expanded={expanded}
      focusDraft={focusDraft}
      onExpandedChange={(value) => {
        setExpanded(value);
        setFocusDraft(false);
      }}
      onCompose={() => {
        setExpanded(true);
        setFocusDraft(true);
      }}
      onDraftChange={(value) => {
        setDraft(value);
        setError(null);
      }}
      onContactChange={setContact}
      onSave={() =>
        void run(
          () => addMemberNote(memberId, draft, contact ? "contact" : "note"),
          () => {
            setDraft("");
            setContact(false);
          },
        )
      }
      onDelete={(id) => void run(() => deleteMemberNote(id))}
    />
  );
}
