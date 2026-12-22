import { and, eq, gt, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/mysql-core";
import { allowedEmails } from "./schema";

/** Days a coach's clients keep their access after the coach's own access ends. */
export const COACH_CLIENTS_GRACE_DAYS = 30;

/** Clients a coach who pays can cover. A coach enabled by hand (no end date) has no limit. */
export const COACH_CLIENTS_LIMIT = 10;

const DAY_MS = 24 * 60 * 60 * 1000;
const coach = alias(allowedEmails, "coach");

/** When the clients of a coach whose access ends at `coachEnd` stop having theirs. */
export const clientsEnd = (coachEnd: Date): Date => new Date(coachEnd.getTime() + COACH_CLIENTS_GRACE_DAYS * DAY_MS);

/**
 * The one rule for "can use the app now", for queries that join `allowed_emails`: the entry exists and
 * has not ended. A client without an end date of their own is covered by their coach, plus the grace days.
 */
export function hasActiveAccess(now: Date) {
  const coachEnded = lte(coach.accessUntil, new Date(now.getTime() - COACH_CLIENTS_GRACE_DAYS * DAY_MS));
  return and(
    isNotNull(allowedEmails.email),
    or(
      gt(allowedEmails.accessUntil, now),
      and(
        isNull(allowedEmails.accessUntil),
        sql`not exists (select 1 from ${allowedEmails} as ${coach} where ${eq(coach.email, allowedEmails.mentorEmail)} and ${coachEnded})`,
      ),
    ),
  );
}
