"use server";

import { requireAllowedSession } from "@/features/auth/infrastructure/session";
import { getDb } from "@/shared/db/get-db";
import { recordActivity } from "./activity-repository";

export type RecordResult = { ok: true } | { ok: false; error: "unauthorized" | "failed" };

/**
 * Records that the signed-in user uploaded a CV file. The CV text itself syncs like any other field; this only
 * counts uploads, which the server cannot tell apart from typing. Takes no arguments: the user comes from the session.
 */
export async function recordCvUpload(): Promise<RecordResult> {
  const session = await requireAllowedSession();
  if (!session) return { ok: false, error: "unauthorized" };
  try {
    await recordActivity(getDb(), session.user.id, "cv_upload");
    return { ok: true };
  } catch (error) {
    console.error("Recording a CV upload failed", error);
    return { ok: false, error: "failed" };
  }
}
