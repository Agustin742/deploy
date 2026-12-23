"use server";

import { isValidEmail } from "@/features/access/domain/email";
import { returnUrl } from "../domain/paths";
import { PLANS } from "../domain/plans";
import type { PurchaseResult } from "../domain/purchase-result";
import { openCheckout, type Buyer } from "./open-checkout";

/** Open to anyone: the buyer has no account yet. Nothing is enabled here, only by a payment read from Mercado Pago. */
export async function openPurchase({ planId, email, payerEmail }: Buyer): Promise<PurchaseResult> {
  if (typeof planId !== "string" || !Object.hasOwn(PLANS, planId)) return { ok: false, error: "failed" };
  if (typeof email !== "string" || !isValidEmail(email)) return { ok: false, error: "invalid_email" };
  if (typeof payerEmail !== "string" || !isValidEmail(payerEmail)) return { ok: false, error: "invalid_payer_email" };
  return openCheckout({ planId, email, payerEmail }, (baseUrl) => returnUrl(baseUrl, planId));
}
