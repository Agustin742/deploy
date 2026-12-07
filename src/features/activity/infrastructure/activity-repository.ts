import type { Database } from "@/shared/db/client";
import type { DbTransaction } from "@/shared/db/rows";
import type { ActivityType } from "../domain/activity-event";
import { activityEvents } from "./schema";

/** Appends one event for `userId`. Inside a sync transaction it commits or rolls back with the batch. */
export async function recordActivity(db: Database | DbTransaction, userId: string, type: ActivityType): Promise<void> {
  await db.insert(activityEvents).values({ userId, type });
}
