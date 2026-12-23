import "server-only";
import { readOwnerEmails } from "@/features/access/infrastructure/owner-env";
import { getDb } from "@/shared/db/get-db";
import type { PlanId } from "../domain/plans";
import type { PurchaseError } from "../domain/purchase-result";
import { createMercadoPago } from "./mercado-pago";
import { findObstacle } from "./purchase-check";
import { startPurchase } from "./subscription-service";

export interface Buyer {
  planId: PlanId;
  /** Email that gets the access. */
  email: string;
  /** Email of the Mercado Pago account that pays. */
  payerEmail: string;
}

export type CheckoutResult = { ok: true; url: string; purchaseId: string } | { ok: false; error: PurchaseError };

/** Checks that paying makes sense and opens the page of Mercado Pago. `returnTo` builds the address to come back to from the app's own. */
export async function openCheckout(buyer: Buyer, returnTo: (baseUrl: string) => string): Promise<CheckoutResult> {
  const token = process.env.MERCADO_PAGO_ACCESS_TOKEN?.trim();
  const baseUrl = process.env.BETTER_AUTH_URL?.trim();
  if (!token || !baseUrl) return { ok: false, error: "unavailable" };
  // Only `pnpm dev:payments` sets it: the app stays on localhost, where Mercado Pago cannot send anyone back.
  const returnOrigin = (process.env.NODE_ENV === "development" && process.env.MERCADO_PAGO_RETURN_ORIGIN?.trim()) || baseUrl;
  try {
    const db = getDb();
    const obstacle = await findObstacle({ db, now: new Date(), owners: readOwnerEmails() }, buyer);
    if (obstacle) return { ok: false, error: obstacle };
    return { ok: true, ...(await startPurchase({ db, provider: createMercadoPago(token), returnUrl: returnTo(returnOrigin) }, buyer)) };
  } catch (error) {
    console.error("[mercado-pago] opening a purchase failed", error);
    return { ok: false, error: "failed" };
  }
}
