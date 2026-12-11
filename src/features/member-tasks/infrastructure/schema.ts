import { bigint, boolean, index, mysqlTable, timestamp, varchar } from "drizzle-orm/mysql-core";
import { user } from "../../../shared/db/schema/auth-schema";
import { long } from "../../../shared/db/schema/columns";

/**
 * Tasks a companion (the member's admin, or the owner) gives a member. The checklist is a JSON list of
 * `{ id, text, done }` kept in the row, so an edit can keep the ticks of the steps that stay. Only the
 * member ticks steps, sends the deliverable and marks it done. Rows disappear with the member.
 */
export const memberTasks = mysqlTable(
  "member_tasks",
  {
    id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
    memberId: varchar("member_id", { length: 36 })
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Normalized email of the companion who created it; kept when that account goes away. */
    authorEmail: varchar("author_email", { length: 255 }).notNull(),
    title: varchar("title", { length: 160 }).notNull(),
    description: long("description"),
    wantsDeliverable: boolean("wants_deliverable").notNull().default(false),
    steps: long("steps"),
    deliverable: long("deliverable"),
    doneAt: timestamp("done_at", { fsp: 3 }),
    createdAt: timestamp("created_at", { fsp: 3 }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { fsp: 3 }).defaultNow().notNull(),
  },
  (t) => [index("member_tasks_member_idx").on(t.memberId, t.createdAt)],
);
