"use client";

import { useState } from "react";
import type { AdminError, AdminResult, AllowedEmailView } from "../domain/allowed-email-view";
import type { ListedRole, StaffRole } from "../domain/role";
import { addAllowedEmail, removeAllowedEmail, setEntryMentor, setEntryRole } from "../infrastructure/admin-actions";
import { AccessAdminView } from "./access-admin-view";

export interface AccessAdminContainerProps {
  viewer: StaffRole;
  owners: string[];
  initialEmails: AllowedEmailView[];
}

export function AccessAdminContainer({ viewer, owners, initialEmails }: AccessAdminContainerProps) {
  const [emails, setEmails] = useState(initialEmails);
  const [draft, setDraft] = useState("");
  const [draftRole, setDraftRole] = useState<ListedRole>("member");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AdminError | null>(null);

  const run = async (action: () => Promise<AdminResult>, onSuccess?: () => void) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await action();
      if (result.ok) {
        setEmails(result.emails);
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
    <AccessAdminView
      viewer={viewer}
      owners={owners}
      emails={emails}
      draft={draft}
      draftRole={draftRole}
      query={query}
      busy={busy}
      error={error}
      onDraftChange={(value) => {
        setDraft(value);
        setError(null);
      }}
      onDraftRoleChange={setDraftRole}
      onQueryChange={setQuery}
      onAdd={() => {
        if (draft.trim()) {
          void run(
            () => addAllowedEmail(draft, draftRole),
            () => {
              setDraft("");
              setDraftRole("member");
            },
          );
        }
      }}
      onRemove={(email) => void run(() => removeAllowedEmail(email))}
      onRoleChange={(email, role) => void run(() => setEntryRole(email, role))}
      onMentorChange={(email, mentor) => void run(() => setEntryMentor(email, mentor))}
    />
  );
}
