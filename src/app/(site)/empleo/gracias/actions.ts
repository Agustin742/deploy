"use server";

import { headers } from "next/headers";
import { readOwnerEmails } from "@/features/access/infrastructure/owner-env";
import { getAuth } from "@/features/auth/infrastructure/auth";
import { getAccess } from "@/features/auth/infrastructure/session";
import { APP_PATH, SIGN_IN_PATH } from "@/features/auth/domain/route-guard";
import { createAttemptLimit } from "@/features/payments/domain/attempts";
import { AGENDA_PATH } from "@/features/payments/domain/paths";
import { confirmPurchase, entryOf } from "@/features/payments/infrastructure/confirm-purchase";
import { rememberedPurchase } from "@/features/payments/infrastructure/purchase-cookie";
import { livePaymentDeps } from "@/features/scheduling/infrastructure/live-payments";
import type { EnterResult } from "@/features/site/ui/career/return-page";
import { getDb } from "@/shared/db/get-db";

/** Each visit asks a few times. */
const allowsCheck = createAttemptLimit(60);
const allowsMail = createAttemptLimit(5);

/** Open to anyone: what is applied is only what Mercado Pago answers, never what comes in the address. */
export async function confirmReturn(paymentId?: string, subscriptionId?: string): Promise<boolean> {
  const address = (await headers()).get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
  const deps = livePaymentDeps();
  if (!deps || !allowsCheck(address, Date.now())) return false;
  try {
    return await confirmPurchase(deps, { paymentId, subscriptionId, purchase: await rememberedPurchase() });
  } catch (error) {
    console.error("[mercado-pago] confirming a return failed", error);
    return false;
  }
}

/** Lets the buyer in. The purchase comes from the signed cookie of the browser that opened it, never from arguments. */
export async function enterAfterPaying(): Promise<EnterResult> {
  const purchase = await rememberedPurchase();
  const access = await getAccess();
  const to = purchase?.planId === "session" ? AGENDA_PATH : APP_PATH;
  if (access.state === "allowed" && (!purchase || access.session.user.email === purchase.email)) return { to };
  if (!purchase) return { to: SIGN_IN_PATH };

  const { email } = purchase;
  const entry = await entryOf({ db: getDb(), now: new Date(), owners: readOwnerEmails() }, purchase);
  if (entry === "none") return { to: SIGN_IN_PATH };
  const request = { headers: await headers() };
  if (entry === "direct") {
    await getAuth().api.enterNewAccount({ ...request, body: { email } });
    return { to };
  }
  if (!allowsMail(email, Date.now())) return { to: SIGN_IN_PATH };
  await getAuth().api.signInMagicLink({ ...request, body: { email, callbackURL: to } });
  return { mailedTo: email };
}
