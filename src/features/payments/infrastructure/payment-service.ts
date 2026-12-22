import { eq } from "drizzle-orm";
import { allowedEmails } from "@/features/access/infrastructure/schema";
import type { Database } from "@/shared/db/client";
import type { DbTransaction } from "@/shared/db/rows";
import { PLANS, type PlanId } from "../domain/plans";
import { recordPayment, type PaymentNews, type ProviderPayment, type Purchase } from "./payments-repository";
import { applyMonth } from "./subscription-access";

export interface PaymentDeps {
  db: Database;
  now: () => Date;
  readPayment: (id: string) => Promise<ProviderPayment | null>;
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

/** A notice only says "look at this payment": the real one is read from Mercado Pago before anything changes. */
export async function receivePayment({ db, now, readPayment }: PaymentDeps, id: string): Promise<PaymentNews> {
  const payment = await readPayment(id);
  if (!payment) return "unknown_purchase";
  return recordPayment(db, payment, async (tx, purchase: Purchase, news) => {
    if (purchase.planId === "coach-year") return applyCoachYear(tx, purchase.email, news, now());
    if (PLANS[purchase.planId as PlanId]?.charge === "monthly") return applyMonth(tx, purchase, news, now());
    // The training gives no access by itself: the founders enable the coach when it ends.
    return false;
  });
}
