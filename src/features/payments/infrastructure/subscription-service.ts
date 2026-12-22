import { and, desc, eq, inArray, isNotNull, or } from "drizzle-orm";
import { normalizeEmail } from "@/features/access/domain/email";
import type { Database } from "@/shared/db/client";
import { PLANS, type Plan, type PlanId } from "../domain/plans";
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
    if (!purchase || PLANS[purchase.planId as PlanId]?.charge !== "monthly" || subscription.amount < purchase.amount) return;
    if (purchase.subscriptionUpdatedAt && subscription.updatedAt < purchase.subscriptionUpdatedAt) return;
    const freeDaysStart = subscription.status === "authorized" && subscription.trial && !purchase.paidUntil;
    await saveSubscription(tx, purchase, {
      subscriptionId: subscription.id,
      subscriptionStatus: subscription.status,
      subscriptionUpdatedAt: subscription.updatedAt,
      ...(freeDaysStart ? { paidUntil: subscription.nextPaymentAt } : {}),
    });
  });
}

/** Free days are given once: not again to an app email or a Mercado Pago account that already had a subscription running. */
async function hadSubscription(db: Database, email: string, payerEmail: string): Promise<boolean> {
  const rows = await db
    .select({ id: purchases.id })
    .from(purchases)
    .where(and(isNotNull(purchases.paidUntil), or(eq(purchases.email, normalizeEmail(email)), eq(purchases.payerEmail, normalizeEmail(payerEmail)))))
    .limit(1);
  return rows.length > 0;
}

/** Saves the purchase and returns the address of Mercado Pago where the person pays. */
export async function startPurchase(
  deps: { db: Database; provider: CheckoutProvider; returnUrl: string },
  buyer: { planId: PlanId; email: string; payerEmail: string },
): Promise<string> {
  const plan = PLANS[buyer.planId];
  const trial = plan.trial && !(await hadSubscription(deps.db, buyer.email, buyer.payerEmail)) ? plan.trial : undefined;
  const purchaseId = await createPurchase(deps.db, buyer);
  const input = { purchaseId, title: plan.name, amount: plan.amount, payerEmail: normalizeEmail(buyer.payerEmail), returnUrl: deps.returnUrl };
  if (plan.charge === "once") return deps.provider.openCheckout({ ...input, instalments: plan.instalments ?? 1 });

  const { id, url } = await deps.provider.openSubscription({ ...input, trial });
  await deps.db.update(purchases).set({ subscriptionId: id }).where(eq(purchases.id, purchaseId));
  return url;
}

/** Cancels what is running for the person (it cannot be undone) and applies it now, without waiting for the notice. */
export async function cancelSubscription(deps: { db: Database; provider: CheckoutProvider }, email: string): Promise<boolean> {
  const running = await deps.db
    .select({ id: purchases.subscriptionId })
    .from(purchases)
    .where(and(eq(purchases.email, normalizeEmail(email)), isNotNull(purchases.subscriptionId), inArray(purchases.subscriptionStatus, ["authorized", "paused"])))
    .orderBy(desc(purchases.createdAt));
  for (const { id } of running) {
    await deps.provider.cancelSubscription(id!);
    await receiveSubscription({ db: deps.db, readSubscription: deps.provider.readSubscription }, id!);
  }
  return running.length > 0;
}
