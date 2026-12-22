import { eq } from "drizzle-orm";
import { normalizeEmail } from "@/features/access/domain/email";
import type { Database } from "@/shared/db/client";
import type { DbTransaction } from "@/shared/db/rows";
import { PLANS, type PlanId } from "../domain/plans";
import { payments, purchases } from "./schema";

export type Purchase = typeof purchases.$inferSelect;

/** A payment as read from Mercado Pago (never as it comes in a notice). */
export interface ProviderPayment {
  id: string;
  purchaseId: string;
  status: string;
  amount: number;
  received: number;
  updatedAt: Date;
}

/**
 * - `approved`: counts now, for the first and only time.
 * - `reversed`: it had counted and the money went back.
 * - `known`: nothing to do.
 * - `unknown_purchase`, `wrong_amount`: refused, nothing stored.
 */
export type PaymentNews = "approved" | "reversed" | "known" | "unknown_purchase" | "wrong_amount";

const REVERSED = ["refunded", "charged_back"];

/** Saves the intention to buy at today's price and returns its id, the `external_reference`. */
export async function createPurchase(db: Database, input: { planId: PlanId; email: string; payerEmail: string }): Promise<string> {
  const id = crypto.randomUUID();
  await db.insert(purchases).values({
    id,
    planId: input.planId,
    email: normalizeEmail(input.email),
    payerEmail: normalizeEmail(input.payerEmail),
    amount: PLANS[input.planId].amount,
  });
  return id;
}

export async function findPurchase(db: Database, id: string): Promise<Purchase | null> {
  const rows = await db.select().from(purchases).where(eq(purchases.id, id)).limit(1);
  return rows[0] ?? null;
}

/** What a payment gives or takes, saved together with the payment: both happen or neither does. */
export type ApplyPayment = (tx: DbTransaction, purchase: Purchase, news: "approved" | "reversed") => Promise<void>;

/** Stores what Mercado Pago says about a payment and tells what changed. Safe to repeat and to run at the same time. */
export async function recordPayment(db: Database, payment: ProviderPayment, apply?: ApplyPayment): Promise<PaymentNews> {
  return db.transaction(async (tx) => {
    // The lock on the purchase makes simultaneous notices of its payments wait for each other.
    const [purchase] = await tx.select().from(purchases).where(eq(purchases.id, payment.purchaseId)).for("update");
    if (!purchase) return "unknown_purchase";
    if (payment.amount < purchase.amount) return "wrong_amount";

    const [saved] = await tx.select().from(payments).where(eq(payments.id, payment.id)).for("update");
    if (saved && saved.purchaseId !== purchase.id) return "unknown_purchase";
    if (saved && payment.updatedAt < saved.providerUpdatedAt) return "known";

    const counts = payment.status === "approved" && !saved?.countedAt;
    const values = {
      status: payment.status,
      amount: payment.amount,
      received: payment.received,
      providerUpdatedAt: payment.updatedAt,
      countedAt: counts ? new Date() : (saved?.countedAt ?? null),
    };
    if (saved) await tx.update(payments).set(values).where(eq(payments.id, payment.id));
    else await tx.insert(payments).values({ id: payment.id, purchaseId: purchase.id, ...values });

    const wentBack = Boolean(saved?.countedAt) && REVERSED.includes(payment.status) && !REVERSED.includes(saved!.status);
    const news = counts ? "approved" : wentBack ? "reversed" : "known";
    if (news !== "known") await apply?.(tx, purchase, news);
    return news;
  });
}
