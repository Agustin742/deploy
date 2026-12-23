import { and, eq, isNotNull, ne } from "drizzle-orm";
import { allowedEmails } from "@/features/access/infrastructure/schema";
import type { DbTransaction } from "@/shared/db/rows";
import { PLANS, type PlanId } from "../domain/plans";
import type { Purchase } from "./payments-repository";
import { purchases } from "./schema";

/** Days the access stays open after a renewal is due, while Mercado Pago tries the charge again. */
export const RENEWAL_GRACE_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Same day of another month; the last day when that month is shorter. */
function addMonths(date: Date, months: number): Date {
  const moved = new Date(date);
  moved.setUTCDate(1);
  moved.setUTCMonth(moved.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(moved.getUTCFullYear(), moved.getUTCMonth() + 1, 0)).getUTCDate();
  moved.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  return moved;
}

/** Whether the subscription will go on charging; only then the renewal days apply. */
const goesOn = (status: string | null) => status !== "cancelled" && status !== "paused";

/** Role a plan gives. */
export const roleOf = (planId: string) => (planId === "solo" || planId === "session" ? "member" : "admin");

/** Latest end given by the person's other subscriptions to the same kind of access. The locking read sees what was just saved. */
export async function otherAccessEnd(tx: DbTransaction, purchase: Purchase): Promise<Date | null> {
  const others = await tx
    .select({ planId: purchases.planId, accessEnd: purchases.accessEnd })
    .from(purchases)
    .where(and(eq(purchases.email, purchase.email), ne(purchases.id, purchase.id), isNotNull(purchases.accessEnd)))
    .for("share");
  return others.reduce<Date | null>((latest, { planId, accessEnd }) => {
    const counts = PLANS[planId as PlanId]?.charge === "monthly" && roleOf(planId) === roleOf(purchase.planId);
    return counts && accessEnd && (!latest || accessEnd > latest) ? accessEnd : latest;
  }, null);
}

/**
 * Moves the access to what the subscription has paid. Someone enabled by hand (no end date) or with
 * another role stays as they are, and a longer access that came from another payment is not shortened.
 * `chargedAt` comes with a charge or its return: then the days that other payments added, such as those
 * of a session, move along with the subscription instead of being absorbed by it.
 */
export async function saveSubscription(tx: DbTransaction, purchase: Purchase, change: Partial<Purchase>, chargedAt?: Date): Promise<void> {
  const next = { ...purchase, ...change };
  if (!next.paidUntil) {
    await tx.update(purchases).set(change).where(eq(purchases.id, purchase.id));
    return;
  }
  const accessEnd = new Date(next.paidUntil.getTime() + (goesOn(next.subscriptionStatus) ? RENEWAL_GRACE_DAYS * DAY_MS : 0));
  await tx.update(purchases).set({ ...change, accessEnd }).where(eq(purchases.id, purchase.id));

  const role = roleOf(purchase.planId);
  const [entry] = await tx.select().from(allowedEmails).where(eq(allowedEmails.email, purchase.email)).for("update");
  if (!entry) {
    // Only time just gained opens the door: old news must not let back in someone who was removed.
    if (purchase.paidUntil && next.paidUntil <= purchase.paidUntil) return;
    await tx.insert(allowedEmails).values({ email: purchase.email, role, accessUntil: accessEnd });
    return;
  }
  if (!entry.accessUntil || entry.role !== role) return;
  if (chargedAt) {
    const other = await otherAccessEnd(tx, purchase);
    const latest = (...dates: (Date | null)[]) => Math.max(...dates.map((date) => date?.getTime() ?? 0));
    const extra = Math.max(0, entry.accessUntil.getTime() - latest(purchase.accessEnd, other, chargedAt));
    await tx.update(allowedEmails).set({ accessUntil: new Date(latest(accessEnd, other) + extra) }).where(eq(allowedEmails.email, purchase.email));
    return;
  }
  const isOurs = entry.accessUntil.getTime() === purchase.accessEnd?.getTime();
  if (isOurs || accessEnd > entry.accessUntil) {
    const other = await otherAccessEnd(tx, purchase);
    const accessUntil = other && other > accessEnd ? other : accessEnd;
    await tx.update(allowedEmails).set({ accessUntil }).where(eq(allowedEmails.email, purchase.email));
  }
}

/** A month more with each charge; a returned one takes its month back. */
export async function applyMonth(tx: DbTransaction, purchase: Purchase, news: "approved" | "reversed", now: Date): Promise<boolean> {
  const from = purchase.paidUntil && purchase.paidUntil > now ? purchase.paidUntil : now;
  const paidUntil = news === "approved" ? addMonths(from, 1) : addMonths(purchase.paidUntil ?? now, -1);
  await saveSubscription(tx, purchase, { paidUntil }, now);
  return true;
}
