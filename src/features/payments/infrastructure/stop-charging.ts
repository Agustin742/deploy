import "server-only";
import { and, eq, isNotNull, isNull, ne, or } from "drizzle-orm";
import { normalizeEmail } from "@/features/access/domain/email";
import type { Database } from "@/shared/db/client";
import { createMercadoPago } from "./mercado-pago";
import { purchases } from "./schema";
import { cancelSubscription } from "./subscription-service";

/**
 * Cancels what Mercado Pago charges a person every month, before a change made by hand that would leave
 * them paying for nothing. Answers false when it could not: then that change must not be made.
 */
export async function stopCharging(db: Database, email: string): Promise<boolean> {
  const mayCharge = await db
    .select({ id: purchases.id })
    .from(purchases)
    .where(
      and(
        eq(purchases.email, normalizeEmail(email)),
        isNotNull(purchases.subscriptionId),
        or(isNull(purchases.subscriptionStatus), ne(purchases.subscriptionStatus, "cancelled")),
      ),
    )
    .limit(1);
  if (mayCharge.length === 0) return true;
  const token = process.env.MERCADO_PAGO_ACCESS_TOKEN?.trim();
  if (!token) return false;
  try {
    await cancelSubscription({ db, provider: createMercadoPago(token) }, email);
    return true;
  } catch (error) {
    console.error("[mercado-pago] cancelling a subscription failed", error);
    return false;
  }
}
