import { and, asc, eq, isNull } from "drizzle-orm";
import type { Database } from "@/shared/db/client";
import type { CoachVariable } from "../domain/coach-variables";
import { coachVariables } from "./schema";

/** Whose list: an admin's normalized email, or null for the owners' list. */
export type CoachKey = string | null;

const ofCoach = (key: CoachKey) => (key === null ? isNull(coachVariables.mentorEmail) : eq(coachVariables.mentorEmail, key));

export async function listCoachVariables(db: Database, key: CoachKey): Promise<CoachVariable[]> {
  return db
    .select({ id: coachVariables.id, name: coachVariables.name, example: coachVariables.example })
    .from(coachVariables)
    .where(ofCoach(key))
    .orderBy(asc(coachVariables.createdAt), asc(coachVariables.id));
}

export async function insertCoachVariable(db: Database, key: CoachKey, name: string, example: string): Promise<void> {
  await db.insert(coachVariables).values({ mentorEmail: key, name, example });
}

/** Deletes the variable only when it belongs to `key`; another companion's id changes nothing. */
export async function deleteCoachVariable(db: Database, key: CoachKey, id: number): Promise<void> {
  await db.delete(coachVariables).where(and(eq(coachVariables.id, id), ofCoach(key)));
}
