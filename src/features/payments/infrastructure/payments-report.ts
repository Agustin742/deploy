import { eq, inArray } from "drizzle-orm";
import { allowedEmails } from "@/features/access/infrastructure/schema";
import type { Database } from "@/shared/db/client";
import { paymentsReport, type Access, type PaymentsReport } from "../domain/payments-report";
import { payments, purchases } from "./schema";
import { roleOf } from "./subscription-access";

const accessOf = (entry: typeof allowedEmails.$inferSelect | null): Access => entry && { role: entry.role, hasEnd: entry.accessUntil !== null };

/** Every payment and what waits for the founders. Callers check that an owner is asking. */
export async function readPaymentsReport(db: Database, now: Date): Promise<PaymentsReport> {
  const [paid, running] = await Promise.all([
    db
      .select()
      .from(payments)
      .innerJoin(purchases, eq(purchases.id, payments.purchaseId))
      .leftJoin(allowedEmails, eq(allowedEmails.email, purchases.email)),
    db
      .select()
      .from(purchases)
      .leftJoin(allowedEmails, eq(allowedEmails.email, purchases.email))
      .where(inArray(purchases.subscriptionStatus, ["authorized", "paused"])),
  ]);
  return paymentsReport(
    paid.map(({ payments: payment, purchases: purchase, allowed_emails: entry }) => ({
      id: payment.id,
      email: purchase.email,
      planId: purchase.planId,
      amount: payment.amount,
      received: payment.received,
      status: payment.status,
      counted: payment.countedAt !== null,
      granted: payment.granted,
      at: payment.countedAt ?? payment.providerUpdatedAt,
      access: accessOf(entry),
    })),
    running.map(({ purchases: { email, planId }, allowed_emails: entry }) => ({ email, planId, role: roleOf(planId), access: accessOf(entry) })),
    now,
  );
}
