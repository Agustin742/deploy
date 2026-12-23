import { bigint, index, json, mysqlTable, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
import { user } from "../../../shared/db/schema/auth-schema";
import { payments } from "../../payments/infrastructure/schema";
import { ownerId } from "../../../shared/db/schema/columns";

/**
 * A recruiter's Google Calendar connection (owners and admins). The refresh token is stored
 * encrypted (see token-crypto.ts); `scopes` is what Google actually granted.
 */
export const calendarConnections = mysqlTable("calendar_connections", {
  userId: ownerId().primaryKey(),
  googleEmail: varchar("google_email", { length: 255 }).notNull(),
  /** Ciphertext, never the plain token. */
  refreshToken: text("refresh_token").notNull(),
  scopes: varchar("scopes", { length: 512 }).notNull(),
  connectedAt: timestamp("connected_at", { fsp: 3 }).defaultNow().notNull(),
});

/** A recruiter's availability settings. The JSON is validated by the scheduling domain, not by the database. `updated_at` is set by the app (MySQL rejects `DEFAULT (now())` with `ON UPDATE`). */
export const schedulingSettings = mysqlTable("scheduling_settings", {
  userId: ownerId().primaryKey(),
  availability: json("availability").notNull(),
  updatedAt: timestamp("updated_at", { fsp: 3 }).defaultNow().$onUpdate(() => new Date()).notNull(),
});

/** A booked session between a member and a recruiter; mirrors the Google Calendar event. */
export const appointments = mysqlTable(
  "appointments",
  {
    id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
    memberId: varchar("member_id", { length: 36 })
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    staffUserId: varchar("staff_user_id", { length: 36 })
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    startAt: timestamp("start_at", { fsp: 3 }).notNull(),
    endAt: timestamp("end_at", { fsp: 3 }).notNull(),
    googleEventId: varchar("google_event_id", { length: 255 }).notNull(),
    meetUrl: varchar("meet_url", { length: 512 }).notNull().default(""),
    /** The Mercado Pago payment this session uses; null when it was paid another way. */
    paymentId: varchar("payment_id", { length: 32 }).references(() => payments.id),
    createdAt: timestamp("created_at", { fsp: 3 }).defaultNow().notNull(),
  },
  (t) => [
    // One session per payment, also when two are booked at once.
    uniqueIndex("appointments_payment_uq").on(t.paymentId),
    // One session per recruiter per start: the database backs the "no double booking" rule.
    uniqueIndex("appointments_staff_start_uq").on(t.staffUserId, t.startAt),
    index("appointments_member_start_idx").on(t.memberId, t.startAt),
  ],
);

/**
 * A member's request for a time, waiting for the recruiter to confirm the payment. It does not block
 * the time: several members may ask for the same one. Confirming turns it into an appointment.
 * `status` is pending, declined (the recruiter rejected it) or unavailable (the time was given to someone else).
 */
export const sessionRequests = mysqlTable(
  "session_requests",
  {
    id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
    memberId: varchar("member_id", { length: 36 })
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    staffUserId: varchar("staff_user_id", { length: 36 })
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    startAt: timestamp("start_at", { fsp: 3 }).notNull(),
    endAt: timestamp("end_at", { fsp: 3 }).notNull(),
    status: varchar("status", { length: 16 }).notNull().default("pending"),
    createdAt: timestamp("created_at", { fsp: 3 }).defaultNow().notNull(),
  },
  (t) => [index("session_requests_member_idx").on(t.memberId, t.startAt), index("session_requests_staff_start_idx").on(t.staffUserId, t.startAt)],
);
