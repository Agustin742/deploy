"use server";

import { headers } from "next/headers";
import { isValidEmail } from "@/features/access/domain/email";
import { createAttemptLimit } from "../domain/attempts";
import { returnUrl } from "../domain/paths";
import { PLANS } from "../domain/plans";
import type { PurchaseResult } from "../domain/purchase-result";
import { openCheckout, type Buyer } from "./open-checkout";
import { rememberPurchase } from "./purchase-cookie";

const allowsAttempt = createAttemptLimit();

/** Open to anyone: the buyer has no account yet. Nothing is enabled here, only by a payment read from Mercado Pago. */
export async function openPurchase({ planId, email, payerEmail }: Buyer): Promise<PurchaseResult> {
  if (typeof planId !== "string" || !Object.hasOwn(PLANS, planId)) return { ok: false, error: "failed" };
  if (typeof email !== "string" || !isValidEmail(email)) return { ok: false, error: "invalid_email" };
  if (typeof payerEmail !== "string" || !isValidEmail(payerEmail)) return { ok: false, error: "invalid_payer_email" };
  // The last address is the one our own proxy saw; the ones before it can be made up.
  const address = (await headers()).get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
  if (!allowsAttempt(address, Date.now())) return { ok: false, error: "too_many" };
  const result = await openCheckout({ planId, email, payerEmail }, (baseUrl) => returnUrl(baseUrl, planId));
  if (!result.ok) return result;
  await rememberPurchase(result.purchaseId);
  return { ok: true, url: result.url };
}
