import "server-only";
import { cookies } from "next/headers";
import { getDb } from "@/shared/db/get-db";
import { provePurchase, readProof } from "../domain/purchase-proof";
import { findPurchase, type Purchase } from "./payments-repository";

const COOKIE = "dyc-purchase";
/** Time to pay and come back. Later, the buyer signs in like anyone else. */
const MAX_AGE_SECONDS = 2 * 60 * 60;

const readSecret = () => process.env.BETTER_AUTH_SECRET?.trim();

/** Marks this browser as the one that opened the purchase. */
export async function rememberPurchase(purchaseId: string): Promise<void> {
  const secret = readSecret();
  if (!secret) return;
  (await cookies()).set(COOKIE, provePurchase(purchaseId, secret), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

/** The purchase this browser opened a short while ago, or null. */
export async function rememberedPurchase(): Promise<Purchase | null> {
  const secret = readSecret();
  const purchaseId = secret && readProof((await cookies()).get(COOKIE)?.value, secret);
  if (!purchaseId) return null;
  const purchase = await findPurchase(getDb(), purchaseId);
  // Checked here too: how long a cookie lives is up to the browser.
  return purchase && purchase.createdAt.getTime() > Date.now() - MAX_AGE_SECONDS * 1000 ? purchase : null;
}
