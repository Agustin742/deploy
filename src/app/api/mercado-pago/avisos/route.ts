import { createMercadoPago } from "@/features/payments/infrastructure/mercado-pago";
import { isSignedNotice } from "@/features/payments/infrastructure/notice-signature";
import { receivePayment } from "@/features/payments/infrastructure/payment-service";
import { receiveSubscription } from "@/features/payments/infrastructure/subscription-service";
import { liveDeps } from "@/features/scheduling/application/booking-deps";
import { settlePaidEmail } from "@/features/scheduling/application/booking-service";
import { getDb } from "@/shared/db/get-db";

const answer = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

/** The payment is already saved: a failure here must not repeat the notice, the Agenda tries again when the member opens it. */
async function confirmPaidSession(email: string): Promise<void> {
  try {
    await settlePaidEmail(liveDeps(), email);
  } catch (error) {
    console.error("[mercado-pago] confirming a paid session failed", error);
  }
}

/**
 * Notices from Mercado Pago (Tus integraciones > Webhooks). Without the keys, or without their
 * signature, every call is refused. A 500 makes them send the notice again later.
 */
export async function POST(request: Request) {
  const query = new URL(request.url).searchParams;
  const dataId = query.get("data.id") ?? "";
  const notice = { dataId, requestId: request.headers.get("x-request-id"), signature: request.headers.get("x-signature") };
  const token = process.env.MERCADO_PAGO_ACCESS_TOKEN?.trim();
  if (!token || !isSignedNotice(notice, process.env.MERCADO_PAGO_WEBHOOK_SECRET?.trim())) return answer(401);

  const type = query.get("type");
  const mercadoPago = createMercadoPago(token);
  try {
    // Each charge of a subscription also comes as a payment. Other kinds are accepted and ignored, so they are not sent again.
    if (type === "payment" && /^\d+$/.test(dataId)) {
      const news = await receivePayment({ db: getDb(), now: () => new Date(), readPayment: mercadoPago.readPayment, onSessionPaid: confirmPaidSession }, dataId);
      if (news === "wrong_amount") console.error("[mercado-pago] payment for less than the price", dataId);
    } else if (type === "subscription_preapproval" && /^\w+$/.test(dataId)) {
      await receiveSubscription({ db: getDb(), readSubscription: mercadoPago.readSubscription }, dataId);
    }
    return answer(200);
  } catch (error) {
    console.error("[mercado-pago] notice failed", dataId, error);
    return answer(500);
  }
}
