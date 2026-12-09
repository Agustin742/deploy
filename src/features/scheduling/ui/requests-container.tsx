"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { StaffRequest } from "../application/booking-types";
import { confirmSessionRequest, declineSessionRequest, type AnswerRequestResult } from "../infrastructure/agenda-actions";
import { REQUEST_ERROR_TEXT } from "./booking-copy";
import { RequestsView } from "./requests-view";

export interface RequestsContainerProps {
  requests: StaffRequest[];
  showRecruiter: boolean;
  timeZone: string;
}

export function RequestsContainer({ requests, showRecruiter, timeZone }: RequestsContainerProps) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const answer = async (id: number, action: (id: number) => Promise<AnswerRequestResult>) => {
    if (busyId !== null) return;
    setBusyId(id);
    setError(null);
    try {
      const result = await action(id);
      if (!result.ok) setError(REQUEST_ERROR_TEXT[result.error]);
      // Even a failed answer can change the list (a taken time closes the request).
      router.refresh();
    } catch {
      setError(REQUEST_ERROR_TEXT.failed);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <RequestsView
      requests={requests}
      showRecruiter={showRecruiter}
      timeZone={timeZone}
      busyId={busyId}
      error={error}
      onConfirm={(id) => void answer(id, confirmSessionRequest)}
      onDecline={(id) => void answer(id, declineSessionRequest)}
    />
  );
}
