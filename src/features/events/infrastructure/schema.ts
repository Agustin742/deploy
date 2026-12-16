import { bigint, boolean, index, mysqlTable, primaryKey, timestamp, varchar } from "drizzle-orm/mysql-core";
import { dateText, huge, ownerId, short } from "../../../shared/db/schema/columns";

/** Networking events the owner publishes. Anyone can see them, signed in or not. */
export const events = mysqlTable(
  "events",
  {
    id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
    name: short("name"),
    date: dateText("date"),
    time: varchar("time", { length: 5 }).notNull().default(""),
    online: boolean("online").notNull().default(false),
    place: short("place"),
    link: varchar("link", { length: 500 }).notNull(),
    hostGoing: boolean("host_going").notNull().default(false),
    /** JPEG as base64. In the database because the host publishes only the build output: files written there are lost. */
    image: huge("image"),
    /** Changes with the image so browsers can keep it forever; empty when there is none. */
    imageVersion: varchar("image_version", { length: 16 }).notNull().default(""),
    createdAt: timestamp("created_at", { fsp: 3 }).defaultNow().notNull(),
  },
  (t) => [index("events_date_idx").on(t.date)],
);

/** Who said "Voy". Rows disappear with the event or the person. */
export const eventAttendance = mysqlTable(
  "event_attendance",
  {
    eventId: bigint("event_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: ownerId(),
    createdAt: timestamp("created_at", { fsp: 3 }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.eventId, t.userId] }), index("event_attendance_user_idx").on(t.userId)],
);
