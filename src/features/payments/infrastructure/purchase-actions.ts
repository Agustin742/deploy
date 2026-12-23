"use server";

import { isValidEmail } from "@/features/access/domain/email";
import { readOwnerEmails } from "@/features/access/infrastructure/owner-env";
import { getDb } from "@/shared/db/get-db";
import { returnUrl } from "../domain/paths";
import { PLANS, type PlanId } from "../domain/plans";
import type { PurchaseResult } from "../domain/purchase-result";
import { createMercadoPago } from "./mercado-pago";
import { findObstacle } from "./purchase-check";
import { startPurchase } from "./subscription-service";

interface Buyer {
  planId: PlanId;
  /** Email that gets the access. */
  email: string;
  /** Email of the Mercado Pago account that pays. */
  payerEmail: string;
}

/** Open to anyone: the buyer has no account yet. Nothing is enabled here, only by a payment read from Mercado Pago. */
export async function openPurchase({ planId, email, payerEmail }: Buyer): Promise<PurchaseResult> {
  if (typeof planId !== "string" || !Object.hasOwn(PLANS, planId)) return { ok: false, error: "failed" };
  if (typeof email !== "string" || !isValidEmail(email)) return { ok: false, error: "invalid_email" };
  if (typeof payerEmail !== "string" || !isValidEmail(payerEmail)) return { ok: false, error: "invalid_payer_email" };
  const token = process.env.MERCADO_PAGO_ACCESS_TOKEN?.trim();
  const baseUrl = process.env.BETTER_AUTH_URL?.trim();
  if (!token || !baseUrl) return { ok: false, error: "unavailable" };
  try {
    const db = getDb();
    const obstacle = await findObstacle({ db, now: new Date(), owners: readOwnerEmails() }, { planId, email });
    if (obstacle) return { ok: false, error: obstacle };
    const provider = createMercadoPago(token);
    return { ok: true, url: await startPurchase({ db, provider, returnUrl: returnUrl(baseUrl, planId) }, { planId, email, payerEmail }) };
  } catch (error) {
    console.error("[mercado-pago] opening a purchase failed", error);
    return { ok: false, error: "failed" };
  }
}
