import { and, asc, eq, isNotNull, isNull } from "drizzle-orm";
import { normalizeEmail } from "@/features/access/domain/email";
import { appointments } from "@/features/scheduling/infrastructure/schema";
import type { Database } from "@/shared/db/client";
import { payments, purchases } from "./schema";

/**
 * Sessions paid and not used yet, oldest first. There is no counter: a payment is used while a session
 * holds its id, so a cancelled session gives it back by itself.
 */
async function unusedPayments(db: Database, email: string): Promise<string[]> {
  const rows = await db
    .select({ id: payments.id })
    .from(payments)
    .innerJoin(purchases, eq(purchases.id, payments.purchaseId))
    .leftJoin(appointments, eq(appointments.paymentId, payments.id))
    .where(and(eq(purchases.email, normalizeEmail(email)), eq(purchases.planId, "session"), isNotNull(payments.countedAt), isNull(appointments.id)))
    .orderBy(asc(payments.countedAt), asc(payments.id));
  return rows.map((row) => row.id);
}

export const countSessionCredits = async (db: Database, email: string): Promise<number> => (await unusedPayments(db, email)).length;

/** The payment the person's next session uses, or null when none is left. */
export const nextSessionPayment = async (db: Database, email: string): Promise<string | null> => (await unusedPayments(db, email))[0] ?? null;
