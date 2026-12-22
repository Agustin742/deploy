import { bigint, boolean, index, mysqlTable, primaryKey, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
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

/** Notes on the board. They stay stored after they come off: the achievements and tips are told on the profile. */
export const boardNotes = mysqlTable(
  "board_notes",
  {
    id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
    userId: ownerId(),
    kind: varchar("kind", { length: 16 }).notNull(),
    text: short("text"),
    hint: short("hint"),
    /** A poster people join instead of answering. */
    joinable: boolean("joinable").notNull().default(false),
    /** LinkedIn or email of who asks for help. Only for whoever offered a hand. */
    contact: varchar("contact", { length: 300 }).notNull().default(""),
    happensAt: timestamp("happens_at", { fsp: 3 }),
    createdAt: timestamp("created_at", { fsp: 3 }).defaultNow().notNull(),
    /** Moved to now when it is solved, or when a newer poster takes its place. */
    endsAt: timestamp("ends_at", { fsp: 3 }).defaultNow().notNull(),
  },
  (t) => [index("board_notes_ends_idx").on(t.endsAt), index("board_notes_user_idx").on(t.userId, t.endsAt)],
);

/** One answer per person and note. The note's kind says what it means: a cheer, a hand, a place in a plan, an answer. */
export const boardAnswers = mysqlTable(
  "board_answers",
  {
    noteId: bigint("note_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => boardNotes.id, { onDelete: "cascade" }),
    userId: ownerId(),
    /** Private on a help note: only its author and who wrote it may read it. */
    text: short("text"),
    createdAt: timestamp("created_at", { fsp: 3 }).defaultNow().notNull(),
    /** When the note's author saw it. */
    seenAt: timestamp("seen_at", { fsp: 3 }),
  },
  (t) => [primaryKey({ columns: [t.noteId, t.userId] }), index("board_answers_user_idx").on(t.userId)],
);

/** Good news the app already offered to pin, so it never insists. */
export const boardOffers = mysqlTable(
  "board_offers",
  {
    userId: ownerId(),
    /** `<application id>:<status>`. */
    offerKey: varchar("offer_key", { length: 100 }).notNull(),
    createdAt: timestamp("created_at", { fsp: 3 }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.offerKey] })],
);
