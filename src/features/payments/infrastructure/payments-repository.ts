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
 * - `approved`: it starts to count (again, when a dispute is won after the money went back).
 * - `reversed`: it was counting and the money went back.
 * - `known`: nothing to do.
 * - `unknown_purchase`: not a sale of ours, nothing stored.
 * - `wrong_amount`: less than the price; stored so the money is not lost from sight, but it never counts.
 */
export type PaymentNews = "approved" | "reversed" | "known" | "unknown_purchase" | "wrong_amount";

const isReversed = (status: string) => status === "refunded" || status === "charged_back";

/** Older than what is saved. At the same moment, a return of the money wins over anything else. */
function isOldNews(payment: ProviderPayment, saved: typeof payments.$inferSelect): boolean {
  if (payment.updatedAt.getTime() === saved.providerUpdatedAt.getTime()) return isReversed(saved.status);
  return payment.updatedAt < saved.providerUpdatedAt;
}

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

/**
 * What a payment gives or takes back, saved together with the payment: both happen or neither does.
 * Answers whether it changed anything; `reversed` is only asked for a payment that did.
 */
export type ApplyPayment = (tx: DbTransaction, purchase: Purchase, news: "approved" | "reversed") => Promise<boolean>;

/** Stores what Mercado Pago says about a payment and tells what changed. Safe to repeat and to run at the same time. */
export async function recordPayment(db: Database, payment: ProviderPayment, apply?: ApplyPayment): Promise<PaymentNews> {
  return db.transaction(async (tx) => {
    // The lock on the purchase makes simultaneous notices of its payments wait for each other.
    const [purchase] = await tx.select().from(purchases).where(eq(purchases.id, payment.purchaseId)).for("update");
    if (!purchase) return "unknown_purchase";
    const [saved] = await tx.select().from(payments).where(eq(payments.id, payment.id)).for("update");
    if (saved && saved.purchaseId !== purchase.id) return "unknown_purchase";
    if (saved && isOldNews(payment, saved)) return "known";

    const enough = payment.amount >= purchase.amount;
    const counted = Boolean(saved?.countedAt);
    const news = !counted && enough && payment.status === "approved" ? "approved" : counted && isReversed(payment.status) ? "reversed" : "known";

    let granted = saved?.granted ?? false;
    if (news === "approved") granted = (await apply?.(tx, purchase, news)) ?? false;
    if (news === "reversed" && granted) {
      await apply?.(tx, purchase, news);
      granted = false;
    }
    const values = {
      status: payment.status,
      amount: payment.amount,
      received: payment.received,
      providerUpdatedAt: payment.updatedAt,
      countedAt: news === "approved" ? new Date() : news === "reversed" ? null : (saved?.countedAt ?? null),
      granted,
    };
    if (saved) await tx.update(payments).set(values).where(eq(payments.id, payment.id));
    else await tx.insert(payments).values({ id: payment.id, purchaseId: purchase.id, ...values });
    return enough ? news : "wrong_amount";
  });
}
