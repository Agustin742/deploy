import { bigint, index, mysqlTable, timestamp, varchar } from "drizzle-orm/mysql-core";
import { ownerId } from "../../../shared/db/schema/columns";

/**
 * Append-only log of what users do (sign-ins, CV uploads, saved reports), read by the owner's metrics.
 * Holds no content: only who, what and when. Rows disappear with the user.
 */
export const activityEvents = mysqlTable(
  "activity_events",
  {
    id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
    userId: ownerId(),
    type: varchar("type", { length: 32 }).notNull(),
    createdAt: timestamp("created_at", { fsp: 3 }).defaultNow().notNull(),
  },
  (t) => [index("activity_events_user_idx").on(t.userId, t.createdAt), index("activity_events_type_idx").on(t.type, t.createdAt)],
);
