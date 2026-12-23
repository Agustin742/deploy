import "server-only";
import type { ConfirmDeps } from "@/features/payments/infrastructure/confirm-purchase";
import { createMercadoPago } from "@/features/payments/infrastructure/mercado-pago";
import { getDb } from "@/shared/db/get-db";
import { liveDeps } from "../application/booking-deps";
import { settlePaidEmail } from "../application/booking-service";

/** The payment is already saved: a failure here must not repeat it, the Agenda tries again when the member opens it. */
async function confirmPaidSession(email: string): Promise<void> {
  try {
    await settlePaidEmail(liveDeps(), email);
  } catch (error) {
    console.error("[mercado-pago] confirming a paid session failed", error);
  }
}

/** What receiving a payment needs, the same for a notice and for a buyer who comes back. Null without the token. */
export function livePaymentDeps(): ConfirmDeps | null {
  const token = process.env.MERCADO_PAGO_ACCESS_TOKEN?.trim();
  if (!token) return null;
  const { readPayment, findPayments, readSubscription } = createMercadoPago(token);
  return { db: getDb(), now: () => new Date(), readPayment, findPayments, readSubscription, onSessionPaid: confirmPaidSession };
}
