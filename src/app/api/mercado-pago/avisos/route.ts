import { isSignedNotice } from "@/features/payments/infrastructure/notice-signature";
import { recordNotice } from "@/features/payments/infrastructure/notice-status";
import { receivePayment } from "@/features/payments/infrastructure/payment-service";
import { receiveSubscription } from "@/features/payments/infrastructure/subscription-service";
import { livePaymentDeps } from "@/features/scheduling/infrastructure/live-payments";

const answer = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Notices from Mercado Pago (Tus integraciones > Webhooks). Without the keys, or without their
 * signature, every call is refused. A 500 makes them send the notice again later.
 */
export async function POST(request: Request) {
  const query = new URL(request.url).searchParams;
  const dataId = query.get("data.id") ?? "";
  const notice = { dataId, requestId: request.headers.get("x-request-id"), signature: request.headers.get("x-signature") };
  const deps = livePaymentDeps();
  if (!deps || !isSignedNotice(notice, process.env.MERCADO_PAGO_WEBHOOK_SECRET?.trim())) {
    recordNotice("refused", new Date());
    return answer(401);
  }

  const type = query.get("type");
  try {
    // Each charge of a subscription also comes as a payment. Other kinds are accepted and ignored, so they are not sent again.
    if (type === "payment" && /^\d+$/.test(dataId)) {
      const news = await receivePayment(deps, dataId);
      if (news === "wrong_amount") console.error("[mercado-pago] payment for less than the price", dataId);
    } else if (type === "subscription_preapproval" && /^\w+$/.test(dataId)) {
      await receiveSubscription(deps, dataId);
    }
    recordNotice("accepted", new Date());
    return answer(200);
  } catch (error) {
    console.error("[mercado-pago] notice failed", dataId, error);
    recordNotice("failed", new Date(), error instanceof Error ? error.message : String(error));
    return answer(500);
  }
}
