import { mysqlTable, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Emails allowed to sign in. The primary key is the normalized (trimmed, lowercase) email, so a
 * duplicate insert is impossible and lookups are exact. Owners (OWNER_EMAILS) are not stored here.
 */
export const allowedEmails = mysqlTable("allowed_emails", {
  email: varchar("email", { length: 255 }).primaryKey(),
  createdAt: timestamp("created_at", { fsp: 3 }).defaultNow().notNull(),
  /** Email of the owner or admin who added it, when known. Never changes after the insert. */
  addedBy: varchar("added_by", { length: 255 }),
  /** `member` or `admin` (see `ListedRole`). */
  role: varchar("role", { length: 16 }).notNull().default("member"),
  /** Admin who follows this member; null means the owner's own pool. */
  mentorEmail: varchar("mentor_email", { length: 255 }),
  /** When a paid access ends; null means it does not end (people enabled by hand). */
  accessUntil: timestamp("access_until", { fsp: 3 }),
});
