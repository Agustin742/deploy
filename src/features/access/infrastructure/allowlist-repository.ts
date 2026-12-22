import { and, desc, eq, inArray } from "drizzle-orm";
import type { Database } from "@/shared/db/client";
import { session, user } from "@/shared/db/schema";
import { normalizeEmail } from "../domain/email";
import { isListedRole, type ListedRole } from "../domain/role";
import { hasActiveAccess } from "./active-access";
import { allowedEmails } from "./schema";

export interface AllowedEmail {
  email: string;
  addedBy: string | null;
  createdAt: Date;
  role: ListedRole;
  mentorEmail: string | null;
}

const columns = {
  email: allowedEmails.email,
  addedBy: allowedEmails.addedBy,
  createdAt: allowedEmails.createdAt,
  role: allowedEmails.role,
  mentorEmail: allowedEmails.mentorEmail,
};

/** An unknown stored role is read as `member`, the role with the least access. */
const toEntry = (row: Omit<AllowedEmail, "role"> & { role: string }): AllowedEmail => ({
  ...row,
  role: isListedRole(row.role) ? row.role : "member",
});

/** The entry for the email, or null when it is not listed (owners are checked separately, they are not stored). */
export async function findAllowed(db: Database, email: string): Promise<AllowedEmail | null> {
  const rows = await db.select(columns).from(allowedEmails).where(eq(allowedEmails.email, normalizeEmail(email))).limit(1);
  return rows[0] ? toEntry(rows[0]) : null;
}

/** The role of an email that can use the app at `now`; null when it is not listed or its access ended. */
export async function findActiveRole(db: Database, email: string, now: Date): Promise<ListedRole | null> {
  const rows = await db
    .select({ role: allowedEmails.role })
    .from(allowedEmails)
    .where(and(eq(allowedEmails.email, normalizeEmail(email)), hasActiveAccess(now)))
    .limit(1);
  if (!rows[0]) return null;
  return isListedRole(rows[0].role) ? rows[0].role : "member";
}

/** Whether the email has a row in the allowlist. */
export async function isListed(db: Database, email: string): Promise<boolean> {
  return (await findAllowed(db, email)) !== null;
}

/** Newest first. With `mentorEmail`, only the members that admin follows. */
export async function listAllowed(db: Database, scope?: { mentorEmail: string }): Promise<AllowedEmail[]> {
  const rows = await db
    .select(columns)
    .from(allowedEmails)
    .where(
      scope
        ? and(eq(allowedEmails.mentorEmail, normalizeEmail(scope.mentorEmail)), eq(allowedEmails.role, "member"))
        : undefined,
    )
    .orderBy(desc(allowedEmails.createdAt), allowedEmails.email);
  return rows.map(toEntry);
}

/** Adds the email; adding one that is already listed is a no-op (role and mentor stay as they were). */
export async function addAllowed(
  db: Database,
  email: string,
  addedBy: string | null,
  options: { role?: ListedRole; mentorEmail?: string | null } = {},
): Promise<void> {
  await db
    .insert(allowedEmails)
    .values({
      email: normalizeEmail(email),
      addedBy: addedBy ? normalizeEmail(addedBy) : null,
      role: options.role ?? "member",
      mentorEmail: options.mentorEmail ? normalizeEmail(options.mentorEmail) : null,
    })
    .onDuplicateKeyUpdate({ set: { email: normalizeEmail(email) } });
}

/**
 * Removes the email and revokes the matching user's sessions, so a later re-add does not revive them.
 * Members of a removed admin go back to the owner's pool.
 */
export async function removeAllowed(db: Database, email: string): Promise<void> {
  const normalized = normalizeEmail(email);
  await db.transaction(async (tx) => {
    await tx.delete(allowedEmails).where(eq(allowedEmails.email, normalized));
    await tx.update(allowedEmails).set({ mentorEmail: null }).where(eq(allowedEmails.mentorEmail, normalized));
    const users = await tx.select({ id: user.id }).from(user).where(eq(user.email, normalized));
    if (users.length > 0) {
      await tx.delete(session).where(inArray(session.userId, users.map((u) => u.id)));
    }
  });
}

/** Changes the role. Demoting an admin sends their members back to the owner's pool; an admin has no mentor. */
export async function setRole(db: Database, email: string, role: ListedRole): Promise<void> {
  const normalized = normalizeEmail(email);
  await db.transaction(async (tx) => {
    await tx
      .update(allowedEmails)
      .set(role === "admin" ? { role, mentorEmail: null } : { role })
      .where(eq(allowedEmails.email, normalized));
    if (role === "member") {
      await tx.update(allowedEmails).set({ mentorEmail: null }).where(eq(allowedEmails.mentorEmail, normalized));
    }
  });
}

/** Assigns the member to an admin, or to the owner's pool with null. Callers check the mentor is an admin. */
export async function setMentor(db: Database, email: string, mentorEmail: string | null): Promise<void> {
  await db
    .update(allowedEmails)
    .set({ mentorEmail: mentorEmail ? normalizeEmail(mentorEmail) : null })
    .where(and(eq(allowedEmails.email, normalizeEmail(email)), eq(allowedEmails.role, "member")));
}
