"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { StaffSession } from "../application/booking-types";
import { cancelSession } from "../infrastructure/agenda-actions";
import { CANCEL_ERROR_TEXT } from "./booking-copy";
import { SessionsView } from "./sessions-view";

export interface SessionsContainerProps {
  sessions: StaffSession[];
  showRecruiter: boolean;
  /** Zone the times are shown in. */
  timeZone: string;
  nowIso?: string;
  disconnectedNames: string[];
}

export function SessionsContainer({ sessions, showRecruiter, timeZone, nowIso, disconnectedNames }: SessionsContainerProps) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cancel = async (id: number) => {
    if (busyId !== null) return;
    setBusyId(id);
    setError(null);
    try {
      const result = await cancelSession(id);
      if (result.ok) router.refresh();
      else setError(CANCEL_ERROR_TEXT[result.error]);
    } catch {
      setError(CANCEL_ERROR_TEXT.failed);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <SessionsView
      sessions={sessions}
      showRecruiter={showRecruiter}
      timeZone={timeZone}
      nowIso={nowIso}
      disconnectedNames={disconnectedNames}
      busyId={busyId}
      error={error}
      onCancel={(id) => void cancel(id)}
    />
  );
}
