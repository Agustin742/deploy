import { bigint, boolean, index, mysqlTable, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
import { huge, long, ownerId, short } from "../../../shared/db/schema/columns";

/** What a person chose to show the community. Apart from `profiles`, which is private and feeds their own search. */
export const memberProfiles = mysqlTable(
  "member_profiles",
  {
    /** The id other people see: the account's own id stays private. */
    id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
    userId: ownerId(),
    name: short("name"),
    what: short("what"),
    city: short("city"),
    help: short("help"),
    seeks: short("seeks"),
    about: long("about"),
    linkedin: varchar("linkedin", { length: 500 }).notNull().default(""),
    portfolio: varchar("portfolio", { length: 500 }).notNull().default(""),
    /** Hidden profiles keep their texts, so the person can come back. */
    published: boolean("published").notNull().default(false),
    publishedAt: timestamp("published_at", { fsp: 3 }).defaultNow().notNull(),
    /** JPEG as base64, like the event images: files written on the host are lost. */
    photo: huge("photo"),
    /** Changes with the photo so browsers can keep it; empty when there is none. */
    photoVersion: varchar("photo_version", { length: 16 }).notNull().default(""),
  },
  (t) => [uniqueIndex("member_profiles_user_idx").on(t.userId), index("member_profiles_published_idx").on(t.published, t.publishedAt)],
);
