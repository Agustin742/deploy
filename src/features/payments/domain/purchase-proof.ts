import { createHmac, timingSafeEqual } from "node:crypto";

const sign = (purchaseId: string, secret: string) => createHmac("sha256", secret).update(`purchase:${purchaseId}`).digest("hex");

/** What the browser that opened a purchase keeps. The id alone proves nothing: it travels in the address of the return. */
export const provePurchase = (purchaseId: string, secret: string): string => `${purchaseId}.${sign(purchaseId, secret)}`;

/** The purchase of a proof made here, or null for anything else. */
export function readProof(proof: string | undefined, secret: string): string | null {
  const [purchaseId, signature] = proof?.split(".") ?? [];
  if (!purchaseId || !signature) return null;
  const expected = Buffer.from(sign(purchaseId, secret));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected) ? purchaseId : null;
}
