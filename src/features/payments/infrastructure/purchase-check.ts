import { and, count, eq, gte, inArray } from "drizzle-orm";
import { normalizeEmail } from "@/features/access/domain/email";
import { findActiveRole } from "@/features/access/infrastructure/allowlist-repository";
import { allowedEmails } from "@/features/access/infrastructure/schema";
import type { Database } from "@/shared/db/client";
import { PLANS, type PlanId } from "../domain/plans";
import type { PurchaseObstacle } from "../domain/purchase-result";
import { purchases } from "./schema";
import { roleOf } from "./subscription-access";

/** Checkouts one email can open in a day. */
export const MAX_PURCHASES_PER_DAY = 10;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * What would make the person pay for nothing, or `null` when they can go on. The training is never
 * stopped by the access: it is worth paying whatever the person has, and the founders make a coach of
 * whoever was a client. Only the owners cannot buy it. A session can always be
 * paid by the founders' own clients: besides the days, it is a session to book.
 */
export async function findObstacle(
  { db, now, owners }: { db: Database; now: Date; owners: readonly string[] },
  buyer: { planId: PlanId; email: string },
): Promise<PurchaseObstacle | null> {
  const email = normalizeEmail(buyer.email);
  const [{ opened }] = await db
    .select({ opened: count() })
    .from(purchases)
    .where(and(eq(purchases.email, email), gte(purchases.createdAt, new Date(now.getTime() - DAY_MS))));
  if (opened >= MAX_PURCHASES_PER_DAY) return "too_many";
  if (buyer.planId === "training") return owners.includes(email) ? "already_enabled" : null;

  const [entry] = await db.select().from(allowedEmails).where(eq(allowedEmails.email, email)).limit(1);
  // No end date of their own and still no access: only a coach whose time ended does that.
  const lostWithCoach = entry && !entry.accessUntil && !owners.includes(email) && !(await findActiveRole(db, email, now));
  if (lostWithCoach) return "coach_ended";
  if (buyer.planId === "session") {
    if (owners.includes(email)) return "already_enabled";
    if (entry && entry.role !== roleOf(buyer.planId)) return "other_role";
    return entry?.mentorEmail && !owners.includes(normalizeEmail(entry.mentorEmail)) ? "other_coach" : null;
  }
  if (owners.includes(email) || (entry && !entry.accessUntil)) return "already_enabled";
  if (entry && entry.role !== roleOf(buyer.planId)) return "other_role";

  const running = await db
    .select({ id: purchases.id })
    .from(purchases)
    .where(and(eq(purchases.email, email), inArray(purchases.subscriptionStatus, ["authorized", "paused"])))
    .limit(1);
  if (running.length > 0) return "subscription_running";

  const hasTimeLeft = Boolean(entry?.accessUntil && entry.accessUntil > now);
  return hasTimeLeft && PLANS[buyer.planId].charge === "monthly" ? "time_left" : null;
}
