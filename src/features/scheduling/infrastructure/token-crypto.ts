import "server-only";
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

/**
 * Encrypts the Google refresh token at rest (AES-256-GCM). The key is derived from the app secret
 * (BETTER_AUTH_SECRET) with HKDF, so rotating that secret makes stored tokens unreadable and the
 * recruiters reconnect. Format: `v1.<iv>.<tag>.<ciphertext>`, each part base64url.
 */
const VERSION = "v1";
const SALT = "deploy-your-career";
const INFO = "calendar-refresh-token";
const IV_BYTES = 12;
const TAG_BYTES = 16;

function deriveKey(secret: string): Buffer {
  return Buffer.from(hkdfSync("sha256", secret, SALT, INFO, 32));
}

export function encryptToken(plain: string, secret: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", deriveKey(secret), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [VERSION, iv.toString("base64url"), tag.toString("base64url"), data.toString("base64url")].join(".");
}

/** Throws when the value is malformed, tampered with or was encrypted with another secret. */
export function decryptToken(cipherText: string, secret: string): string {
  const parts = cipherText.split(".");
  if (parts.length !== 4 || parts[0] !== VERSION) throw new Error("Unsupported token format");
  const [iv, tag, data] = parts.slice(1).map((part) => Buffer.from(part, "base64url"));
  if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES) throw new Error("Malformed token");
  const decipher = createDecipheriv("aes-256-gcm", deriveKey(secret), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}
