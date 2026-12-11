import { createHmac, timingSafeEqual } from "node:crypto";

/** Shorter secrets are treated as missing: the cron route then refuses every call. */
const MIN_SECRET_LENGTH = 32;

const equal = (a: string, b: string): boolean => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/** Signature that lets the unsubscribe link act for this member only, without a session. */
export function signUnsubscribe(userId: string, secret: string): string {
  return createHmac("sha256", secret).update(`reminder-unsubscribe:${userId}`).digest("base64url");
}

export function verifyUnsubscribe(userId: string, token: string, secret: string): boolean {
  return token !== "" && equal(token, signUnsubscribe(userId, secret));
}

/** The cron call must carry `Authorization: Bearer <CRON_SECRET>`. */
export function isCronAuthorized(header: string | null, secret: string | undefined): boolean {
  if (!secret || secret.length < MIN_SECRET_LENGTH || !header) return false;
  return equal(header, `Bearer ${secret}`);
}
