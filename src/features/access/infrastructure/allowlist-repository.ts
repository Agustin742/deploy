import { and, count, desc, eq, inArray, isNull } from "drizzle-orm";
import type { Database } from "@/shared/db/client";
import type { DbTransaction } from "@/shared/db/rows";
import { session, user } from "@/shared/db/schema";
import { normalizeEmail } from "../domain/email";
import { isListedRole, type ListedRole } from "../domain/role";
import { clientsEnd, COACH_CLIENTS_LIMIT, hasActiveAccess } from "./active-access";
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
  db: Database | DbTransaction,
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

/** Clients who use the app through their coach: the ones without an end date of their own. */
const coveredBy = (coachEmail: string) =>
  and(eq(allowedEmails.mentorEmail, coachEmail), eq(allowedEmails.role, "member"), isNull(allowedEmails.accessUntil));

/** Adds a client of the coach; false when the coach pays and already covers all the clients they can. */
export async function addClient(db: Database, email: string, coachEmail: string): Promise<boolean> {
  const coach = normalizeEmail(coachEmail);
  return db.transaction(async (tx) => {
    // The lock on the coach makes two additions at once wait for each other.
    const [entry] = await tx.select({ accessUntil: allowedEmails.accessUntil }).from(allowedEmails).where(eq(allowedEmails.email, coach)).for("update");
    if (entry?.accessUntil) {
      const [covered] = await tx.select({ clients: count() }).from(allowedEmails).where(coveredBy(coach));
      if (covered!.clients >= COACH_CLIENTS_LIMIT) return false;
    }
    await addAllowed(tx, email, coach, { mentorEmail: coach });
    return true;
  });
}

/**
 * Sends the members of an admin to the owner's pool. When the admin had an end date, the clients they
 * covered keep the app only for the days they would have had if the access ended now.
 */
async function releaseClients(tx: DbTransaction, coachEmail: string, now: Date): Promise<void> {
  const [coach] = await tx.select({ accessUntil: allowedEmails.accessUntil }).from(allowedEmails).where(eq(allowedEmails.email, coachEmail)).for("update");
  if (coach?.accessUntil) {
    const end = coach.accessUntil < now ? coach.accessUntil : now;
    await tx.update(allowedEmails).set({ accessUntil: clientsEnd(end) }).where(coveredBy(coachEmail));
  }
  await tx.update(allowedEmails).set({ mentorEmail: null }).where(eq(allowedEmails.mentorEmail, coachEmail));
}

/**
 * Closes the sessions opened by paying with an email nobody proved yet. Before giving that email something
 * by hand: whoever paid may not be its owner. The real one comes in with a link.
 */
export async function closeUnprovenSessions(db: Database, email: string): Promise<void> {
  const users = await db
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.email, normalizeEmail(email)), eq(user.emailVerified, false)));
  if (users.length > 0) await db.delete(session).where(inArray(session.userId, users.map(({ id }) => id)));
}

/**
 * Removes the email and revokes the matching user's sessions, so a later re-add does not revive them.
 * Members of a removed admin go back to the owner's pool.
 */
export async function removeAllowed(db: Database, email: string, now = new Date()): Promise<void> {
  const normalized = normalizeEmail(email);
  await db.transaction(async (tx) => {
    await releaseClients(tx, normalized, now);
    await tx.delete(allowedEmails).where(eq(allowedEmails.email, normalized));
    const users = await tx.select({ id: user.id }).from(user).where(eq(user.email, normalized));
    if (users.length > 0) {
      await tx.delete(session).where(inArray(session.userId, users.map((u) => u.id)));
    }
  });
}

/**
 * Changes the role. Demoting an admin sends their members back to the owner's pool; an admin has no
 * mentor. Whoever the founders change by hand is enabled by hand: what they had paid no longer sets an end.
 */
export async function setRole(db: Database, email: string, role: ListedRole, now = new Date()): Promise<void> {
  const normalized = normalizeEmail(email);
  await db.transaction(async (tx) => {
    // Before the change: how long their clients keep the app depends on the end date the admin had.
    if (role === "member") await releaseClients(tx, normalized, now);
    await tx
      .update(allowedEmails)
      .set({ role, accessUntil: null, ...(role === "admin" ? { mentorEmail: null } : {}) })
      .where(eq(allowedEmails.email, normalized));
  });
}

/** Assigns the member to an admin, or to the owner's pool with null. Callers check the mentor is an admin. */
export async function setMentor(db: Database, email: string, mentorEmail: string | null): Promise<void> {
  await db
    .update(allowedEmails)
    .set({ mentorEmail: mentorEmail ? normalizeEmail(mentorEmail) : null })
    .where(and(eq(allowedEmails.email, normalizeEmail(email)), eq(allowedEmails.role, "member")));
}
