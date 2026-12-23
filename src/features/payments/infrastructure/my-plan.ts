import { and, desc, eq, inArray, isNotNull, or } from "drizzle-orm";
import { normalizeEmail } from "@/features/access/domain/email";
import { allowedEmails } from "@/features/access/infrastructure/schema";
import type { Database } from "@/shared/db/client";
import { openAfterCancel, subscriptionState, type MyPlan } from "../domain/my-plan";
import { PLANS, type PlanId } from "../domain/plans";
import { otherAccessEnd } from "./subscription-access";
import { payments, purchases } from "./schema";

const RETURNED = ["refunded", "charged_back"];
const nameOf = (planId: string) => PLANS[planId as PlanId]?.name ?? planId;

/** What the person has, what will be charged and what they paid. */
export async function readMyPlan(db: Database, person: string, now: Date): Promise<MyPlan> {
  const email = normalizeEmail(person);
  const [[access], subscriptions, paid] = await Promise.all([
    db.select({ accessUntil: allowedEmails.accessUntil }).from(allowedEmails).where(eq(allowedEmails.email, email)).limit(1),
    db
      .select()
      .from(purchases)
      .where(and(eq(purchases.email, email), inArray(purchases.subscriptionStatus, ["authorized", "paused", "cancelled"])))
      .orderBy(desc(purchases.createdAt)),
    db
      .select({ id: payments.id, purchaseId: payments.purchaseId, planId: purchases.planId, amount: payments.amount, status: payments.status, countedAt: payments.countedAt, updatedAt: payments.providerUpdatedAt })
      .from(payments)
      .innerJoin(purchases, eq(purchases.id, payments.purchaseId))
      .where(and(eq(purchases.email, email), or(isNotNull(payments.countedAt), inArray(payments.status, RETURNED))))
      .orderBy(desc(payments.providerUpdatedAt)),
  ]);

  const accessUntil = access?.accessUntil ?? null;
  // What is still charged matters most; a cancelled one is shown only while what it paid lasts.
  const current =
    subscriptions.find(({ subscriptionStatus }) => subscriptionStatus !== "cancelled") ?? subscriptions.find(({ paidUntil }) => paidUntil && paidUntil > now);
  const other = current ? await db.transaction((tx) => otherAccessEnd(tx, current)) : null;
  const afterCancel = current ? openAfterCancel({ accessUntil, accessEnd: current.accessEnd, paidUntil: current.paidUntil }) : null;

  return {
    accessUntil: accessUntil?.toISOString() ?? null,
    subscription: current
      ? {
          name: nameOf(current.planId),
          amount: current.amount,
          state: subscriptionState({ status: current.subscriptionStatus, paidUntil: current.paidUntil, charged: paid.some(({ purchaseId, countedAt }) => purchaseId === current.id && countedAt) }, now),
          paidUntil: current.paidUntil?.toISOString() ?? null,
          openAfterCancel: (afterCancel && other && other > afterCancel ? other : afterCancel)?.toISOString() ?? null,
        }
      : null,
    payments: paid.map(({ id, planId, amount, status, countedAt, updatedAt }) => ({
      id,
      name: nameOf(planId),
      amount,
      paidAt: (countedAt ?? updatedAt).toISOString(),
      returned: RETURNED.includes(status),
    })),
  };
}
