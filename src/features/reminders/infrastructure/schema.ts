import { mysqlTable, timestamp } from "drizzle-orm/mysql-core";
import { dateText, long, ownerId } from "../../../shared/db/schema/columns";

/**
 * The daily reminder email, per member: what the last one asked (so the next one only goes out with a
 * new question) and whether the member asked for no more. Rows disappear with the member.
 */
export const reminderEmails = mysqlTable("reminder_emails", {
  userId: ownerId().primaryKey(),
  /** Day the last email went out (YYYY-MM-DD, Buenos Aires); '' before the first. */
  lastSentOn: dateText("last_sent_on"),
  /** JSON list of the `digestKey`s the last email asked. */
  lastKeys: long("last_keys"),
  /** Set when the member used the unsubscribe link; no email goes out after it. */
  unsubscribedAt: timestamp("unsubscribed_at", { fsp: 3 }),
});
