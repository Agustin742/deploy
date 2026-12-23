"use client";

import { useState } from "react";
import type { EndedAccess } from "../domain/ended-access";
import { cancelMyPlan } from "../infrastructure/my-plan-actions";
import { EndedAccessView } from "./ended-access-view";

/** Takes the place of the sign-in form for someone signed in whose access ended. */
export function EndedAccessContainer({ email, initial }: { email: string; initial: EndedAccess }) {
  const [ended, setEnded] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [cancelFailed, setCancelFailed] = useState(false);

  const cancel = async () => {
    if (busy) return;
    setBusy(true);
    setCancelFailed(false);
    const result = await cancelMyPlan().catch(() => null);
    if (result?.ok) setEnded((was) => (was.reason === "time" ? { ...was, charging: null } : was));
    else setCancelFailed(true);
    setBusy(false);
  };

  return <EndedAccessView email={email} ended={ended} busy={busy} cancelFailed={cancelFailed} onCancel={() => void cancel()} />;
}
