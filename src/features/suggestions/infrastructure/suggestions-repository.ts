import { and, count, desc, eq, gte } from "drizzle-orm";
import type { Database } from "@/shared/db/client";
import { allowedEmails } from "@/features/access/infrastructure/schema";
import { user } from "@/shared/db/schema/auth-schema";
import { suggestions } from "./schema";

export interface MySuggestion {
  id: number;
  body: string;
  createdAt: string;
}

export interface StaffSuggestion extends MySuggestion {
  name: string;
  email: string;
}

export async function insertSuggestion(db: Database, row: { userId: string; body: string }) {
  await db.insert(suggestions).values(row);
}

export async function countSince(db: Database, userId: string, since: Date): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(suggestions)
    .where(and(eq(suggestions.userId, userId), gte(suggestions.createdAt, since)));
  return row?.n ?? 0;
}

/** What one member sent, newest first. */
export async function listMine(db: Database, userId: string): Promise<MySuggestion[]> {
  const rows = await db
    .select({ id: suggestions.id, body: suggestions.body, createdAt: suggestions.createdAt })
    .from(suggestions)
    .where(eq(suggestions.userId, userId))
    .orderBy(desc(suggestions.createdAt), desc(suggestions.id));
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}

/**
 * Suggestions with who sent them, newest first: everyone's, or with `mentorEmail` (normalized) only those
 * of that admin's members, the same members an admin sees everywhere else.
 */
export async function listForStaff(db: Database, scope: { mentorEmail?: string } = {}): Promise<StaffSuggestion[]> {
  const rows = await db
    .select({ id: suggestions.id, body: suggestions.body, createdAt: suggestions.createdAt, name: user.name, email: user.email })
    .from(suggestions)
    .innerJoin(user, eq(user.id, suggestions.userId))
    .leftJoin(allowedEmails, eq(allowedEmails.email, user.email))
    .where(scope.mentorEmail === undefined ? undefined : eq(allowedEmails.mentorEmail, scope.mentorEmail))
    .orderBy(desc(suggestions.createdAt), desc(suggestions.id));
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}
