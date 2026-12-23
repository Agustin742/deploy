import { and, desc, eq, isNotNull, isNull, ne, or } from "drizzle-orm";
import { normalizeEmail } from "@/features/access/domain/email";
import type { Database } from "@/shared/db/client";
import { PLANS, type Plan, type PlanId } from "../domain/plans";
import type { DbTransaction } from "@/shared/db/rows";
import { createPurchase } from "./payments-repository";
import { purchases } from "./schema";
import { saveSubscription } from "./subscription-access";

/** A subscription as read from Mercado Pago (never as it comes in a notice). */
export interface ProviderSubscription {
  id: string;
  purchaseId: string;
  status: string;
  amount: number;
  /** Whether it started with free days. */
  trial: boolean;
  nextPaymentAt: Date | null;
  updatedAt: Date;
}

interface CheckoutInput {
  purchaseId: string;
  title: string;
  amount: number;
  payerEmail: string;
  returnUrl: string;
}

/** What the app asks of Mercado Pago to sell and cancel. */
export interface CheckoutProvider {
  openCheckout(input: CheckoutInput & { instalments: number }): Promise<string>;
  openSubscription(input: CheckoutInput & { trial?: Plan["trial"] }): Promise<{ id: string; url: string }>;
  cancelSubscription(id: string): Promise<void>;
  readSubscription(id: string): Promise<ProviderSubscription | null>;
}

/** Applies the current state of a subscription. The months come from its payments; here, only the free days and its end. */
export async function receiveSubscription(deps: { db: Database; readSubscription: CheckoutProvider["readSubscription"] }, id: string): Promise<void> {
  const subscription = await deps.readSubscription(id);
  if (!subscription) return;
  await deps.db.transaction(async (tx) => {
    const [purchase] = await tx.select().from(purchases).where(eq(purchases.id, subscription.purchaseId)).for("update");
    if (!purchase || PLANS[purchase.planId as PlanId]?.charge !== "monthly") return;
    if (purchase.subscriptionUpdatedAt && subscription.updatedAt < purchase.subscriptionUpdatedAt) return;
    // Asked again here: several checkouts with free days can be opened before any is accepted.
    const freeDaysStart =
      subscription.status === "authorized" &&
      subscription.trial &&
      subscription.amount >= purchase.amount &&
      !purchase.paidUntil &&
      !(await hadSubscription(tx, purchase.email, purchase.payerEmail));
    await saveSubscription(tx, purchase, {
      subscriptionId: subscription.id,
      subscriptionStatus: subscription.status,
      subscriptionUpdatedAt: subscription.updatedAt,
      ...(freeDaysStart ? { paidUntil: subscription.nextPaymentAt } : {}),
    });
  });
}

/** Free days are given once: not again to an app email or a Mercado Pago account that already had a subscription running. */
async function hadSubscription(db: Database | DbTransaction, email: string, payerEmail: string): Promise<boolean> {
  const rows = await db
    .select({ id: purchases.id })
    .from(purchases)
    .where(and(isNotNull(purchases.paidUntil), or(eq(purchases.email, normalizeEmail(email)), eq(purchases.payerEmail, normalizeEmail(payerEmail)))))
    .limit(1);
  return rows.length > 0;
}

/** Saves the purchase and returns it with the address of Mercado Pago where the person pays. */
export async function startPurchase(
  deps: { db: Database; provider: CheckoutProvider; returnUrl: string },
  buyer: { planId: PlanId; email: string; payerEmail: string },
): Promise<{ purchaseId: string; url: string }> {
  const plan = PLANS[buyer.planId];
  const trial = plan.trial && !(await hadSubscription(deps.db, buyer.email, buyer.payerEmail)) ? plan.trial : undefined;
  const purchaseId = await createPurchase(deps.db, buyer);
  const input = { purchaseId, title: plan.name, amount: plan.amount, payerEmail: normalizeEmail(buyer.payerEmail), returnUrl: deps.returnUrl };
  if (plan.charge === "once") {
    return { purchaseId, url: await deps.provider.openCheckout({ ...input, instalments: plan.instalments ?? 1 }) };
  }

  const { id, url } = await deps.provider.openSubscription({ ...input, trial });
  await deps.db.update(purchases).set({ subscriptionId: id }).where(eq(purchases.id, purchaseId));
  return { purchaseId, url };
}

const isRunning = (status: string | null) => status === "authorized" || status === "paused";

/**
 * Cancels what is running for the person (it cannot be undone) and applies it now, without waiting for
 * the notice. Mercado Pago is asked for the current state, because a notice may have been lost.
 */
export async function cancelSubscription(deps: { db: Database; provider: CheckoutProvider }, email: string): Promise<boolean> {
  const { db, provider } = deps;
  const candidates = await db
    .select()
    .from(purchases)
    .where(
      and(
        eq(purchases.email, normalizeEmail(email)),
        isNotNull(purchases.subscriptionId),
        or(isNull(purchases.subscriptionStatus), ne(purchases.subscriptionStatus, "cancelled")),
      ),
    )
    .orderBy(desc(purchases.createdAt));
  let ended = false;
  for (const { subscriptionId, subscriptionStatus, paidUntil } of candidates) {
    const id = subscriptionId!;
    const current = await provider.readSubscription(id);
    if (!current) continue;
    const running = isRunning(current.status);
    if (running) await provider.cancelSubscription(id);
    // Already cancelled there but not saved here: only the saving is left.
    if (!running && !(current.status === "cancelled" && (paidUntil || isRunning(subscriptionStatus)))) continue;
    await receiveSubscription({ db, readSubscription: provider.readSubscription }, id);
    ended = true;
  }
  return ended;
}
