import { findAllowed } from "@/features/access/infrastructure/allowlist-repository";
import type { Database } from "@/shared/db/client";
import { endedAccess, type EndedAccess } from "../domain/ended-access";
import { readMyPlan } from "./my-plan";

/** For someone without access: why it ended, or null when they are not on the list. */
export async function readEndedAccess(db: Database, email: string, now: Date): Promise<EndedAccess | null> {
  if (!(await findAllowed(db, email))) return null;
  return endedAccess(await readMyPlan(db, email, now));
}
