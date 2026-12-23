"use client";

import { useCallback, useEffect, useState } from "react";
import type { MyPlan } from "../domain/my-plan";
import { cancelMyPlan, loadMyPlan } from "../infrastructure/my-plan-actions";
import { MyPlanView } from "./my-plan-view";

/** "Mi plan", from the account menu. Loads when opened. */
export function MyPlanContainer() {
  const [plan, setPlan] = useState<MyPlan | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cancelFailed, setCancelFailed] = useState(false);

  const load = useCallback(async () => {
    setLoadFailed(false);
    const result = await loadMyPlan().catch(() => null);
    if (result?.ok) setPlan(result.plan);
    else setLoadFailed(true);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading from the server once, when the section opens
    void load();
  }, [load]);

  const cancel = async () => {
    if (busy) return;
    setBusy(true);
    setCancelFailed(false);
    const result = await cancelMyPlan().catch(() => null);
    if (result?.ok) {
      setPlan(result.plan);
      setAsking(false);
    } else {
      setCancelFailed(true);
    }
    setBusy(false);
  };

  return (
    <MyPlanView
      plan={plan}
      loadFailed={loadFailed}
      asking={asking}
      busy={busy}
      cancelFailed={cancelFailed}
      onRetry={() => void load()}
      onAsk={() => setAsking(true)}
      onKeep={() => {
        if (busy) return;
        setAsking(false);
        setCancelFailed(false);
      }}
      onCancel={() => void cancel()}
    />
  );
}
