import "server-only";
import { eq } from "drizzle-orm";
import type { Database } from "@/shared/db/client";
import { schedulingSettings } from "./schema";

/** The stored availability exactly as saved, or null. The scheduling domain validates its shape. */
export async function readSettings(db: Database, userId: string): Promise<unknown | null> {
  const [row] = await db
    .select({ availability: schedulingSettings.availability })
    .from(schedulingSettings)
    .where(eq(schedulingSettings.userId, userId));
  return row ? row.availability : null;
}

export async function saveSettings(db: Database, userId: string, availability: unknown): Promise<void> {
  await db
    .insert(schedulingSettings)
    .values({ userId, availability })
    .onDuplicateKeyUpdate({ set: { availability } });
}
