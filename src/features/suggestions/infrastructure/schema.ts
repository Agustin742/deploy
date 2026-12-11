import { bigint, index, mysqlTable, timestamp } from "drizzle-orm/mysql-core";
import { long, ownerId } from "../../../shared/db/schema/columns";

/** What members would like the platform to have, read by the staff. Rows disappear with the member. */
export const suggestions = mysqlTable(
  "suggestions",
  {
    id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
    userId: ownerId(),
    body: long("body"),
    createdAt: timestamp("created_at", { fsp: 3 }).defaultNow().notNull(),
  },
  (t) => [index("suggestions_created_idx").on(t.createdAt), index("suggestions_user_idx").on(t.userId, t.createdAt)],
);
