"use server";

import { requireAllowedSession } from "@/features/auth/infrastructure/session";
import { getDb } from "@/shared/db/get-db";
import type { ActivityType } from "../domain/activity-event";
import { recordActivity } from "./activity-repository";

export type RecordResult = { ok: true } | { ok: false; error: "unauthorized" | "failed" };

async function recordForSession(type: ActivityType, what: string): Promise<RecordResult> {
  const session = await requireAllowedSession();
  if (!session) return { ok: false, error: "unauthorized" };
  try {
    await recordActivity(getDb(), session.user.id, type);
    return { ok: true };
  } catch (error) {
    console.error(`Recording ${what} failed`, error);
    return { ok: false, error: "failed" };
  }
}

/**
 * Records that the signed-in user uploaded a CV file. The CV text itself syncs like any other field; this only
 * counts uploads, which the server cannot tell apart from typing. Takes no arguments: the user comes from the session.
 */
export async function recordCvUpload(): Promise<RecordResult> {
  return recordForSession("cv_upload", "a CV upload");
}

/**
 * Records that the signed-in user answered a reminder. The answer itself syncs as an application change, which the
 * server cannot tell apart from editing the application by hand. Takes no arguments: the user comes from the session.
 */
export async function recordReminderAnswer(): Promise<RecordResult> {
  return recordForSession("reminder_answered", "a reminder answer");
}
