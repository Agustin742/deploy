import { bigint, index, mysqlTable, timestamp, varchar } from "drizzle-orm/mysql-core";
import { user } from "../../../shared/db/schema/auth-schema";
import { long } from "../../../shared/db/schema/columns";

/**
 * Private notes the staff (owners and admins) write about a member. Members never read them.
 * `kind` is `note`, `contact` (the recruiter reached out) or `help` (the member asked for help from a
 * reminder answer; written by the member, `authorEmail` is theirs); rows disappear with the member.
 */
export const memberNotes = mysqlTable(
  "member_notes",
  {
    id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
    memberId: varchar("member_id", { length: 36 })
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Normalized email of the owner or admin who wrote it; kept when that account goes away. */
    authorEmail: varchar("author_email", { length: 255 }).notNull(),
    kind: varchar("kind", { length: 16 }).notNull().default("note"),
    body: long("body"),
    createdAt: timestamp("created_at", { fsp: 3 }).defaultNow().notNull(),
  },
  (t) => [index("member_notes_member_idx").on(t.memberId, t.createdAt)],
);
