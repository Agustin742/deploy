import { eq } from "drizzle-orm";
import { allowedEmails } from "@/features/access/infrastructure/schema";
import type { Database } from "@/shared/db/client";
import type { DbTransaction } from "@/shared/db/rows";
import { PLANS, SESSION_ACCESS_DAYS, type PlanId } from "../domain/plans";
import { recordPayment, type PaymentNews, type ProviderPayment, type Purchase } from "./payments-repository";
import { applyMonth, otherAccessEnd } from "./subscription-access";

export interface PaymentDeps {
  db: Database;
  now: () => Date;
  readPayment: (id: string) => Promise<ProviderPayment | null>;
  /** After a session was paid and saved, so the time asked for can be confirmed. */
  onSessionPaid?: (email: string) => Promise<void>;
}

function addYears(date: Date, years: number): Date {
  const moved = new Date(date);
  moved.setUTCFullYear(moved.getUTCFullYear() + years);
  return moved;
}

/**
 * The coach's year. Someone enabled by hand (no end date) is left as they are, and a payment never
 * changes a role or a coach: those cases stay recorded for the founders.
 */
async function applyCoachYear(tx: DbTransaction, email: string, news: "approved" | "reversed", now: Date): Promise<boolean> {
  const [entry] = await tx.select().from(allowedEmails).where(eq(allowedEmails.email, email)).for("update");
  if (!entry) {
    if (news === "reversed") return false;
    await tx.insert(allowedEmails).values({ email, role: "admin", accessUntil: addYears(now, 1) });
    return true;
  }
  if (entry.role !== "admin" || !entry.accessUntil) return false;
  const from = entry.accessUntil > now ? entry.accessUntil : now;
  const accessUntil = news === "approved" ? addYears(from, 1) : addYears(entry.accessUntil, -1);
  await tx.update(allowedEmails).set({ accessUntil }).where(eq(allowedEmails.email, email));
  return true;
}

/**
 * The days a session adds. Someone enabled by hand, or with another role, stays as they are. Money
 * returned takes its days back, but never the time a subscription of the person paid.
 */
async function applySession(tx: DbTransaction, purchase: Purchase, news: "approved" | "reversed", now: Date): Promise<boolean> {
  const days = SESSION_ACCESS_DAYS * 24 * 60 * 60 * 1000;
  const { email } = purchase;
  const [entry] = await tx.select().from(allowedEmails).where(eq(allowedEmails.email, email)).for("update");
  if (!entry) {
    if (news === "reversed") return false;
    await tx.insert(allowedEmails).values({ email, role: "member", accessUntil: new Date(now.getTime() + days) });
    return true;
  }
  if (entry.role !== "member" || !entry.accessUntil) return false;
  let accessUntil: Date;
  if (news === "approved") {
    accessUntil = new Date(Math.max(entry.accessUntil.getTime(), now.getTime()) + days);
  } else {
    const subscribed = await otherAccessEnd(tx, purchase);
    accessUntil = new Date(Math.max(entry.accessUntil.getTime() - days, subscribed?.getTime() ?? 0));
  }
  await tx.update(allowedEmails).set({ accessUntil }).where(eq(allowedEmails.email, email));
  return true;
}

/** A notice only says "look at this payment": the real one is read from Mercado Pago before anything changes. */
export async function receivePayment({ db, now, readPayment, onSessionPaid }: PaymentDeps, id: string): Promise<PaymentNews> {
  const payment = await readPayment(id);
  if (!payment) return "unknown_purchase";
  let paidBy: string | null = null;
  const result = await recordPayment(db, payment, async (tx, purchase: Purchase, news) => {
    if (purchase.planId === "session") {
      if (news === "approved") paidBy = purchase.email;
      return applySession(tx, purchase, news, now());
    }
    if (purchase.planId === "coach-year") return applyCoachYear(tx, purchase.email, news, now());
    if (PLANS[purchase.planId as PlanId]?.charge === "monthly") return applyMonth(tx, purchase, news, now());
    // The training gives no access by itself: the founders enable the coach when it ends.
    return false;
  });
  if (paidBy) await onSessionPaid?.(paidBy);
  return result;
}
