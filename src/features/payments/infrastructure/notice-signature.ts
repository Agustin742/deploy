import { createHmac, timingSafeEqual } from "node:crypto";

export interface SignedNotice {
  /** `data.id` of the query string. */
  dataId: string;
  /** Header `x-request-id`. */
  requestId: string | null;
  /** Header `x-signature`: `ts=<time>,v1=<hash>`. */
  signature: string | null;
}

/**
 * Whether Mercado Pago signed the notice with our secret. Same text and hash as their official SDK
 * (mercadopago 3.7.0, WebhookSignatureValidator). Without a secret nothing is accepted.
 */
export function isSignedNotice({ dataId, requestId, signature }: SignedNotice, secret: string | undefined): boolean {
  if (!secret || !signature) return false;
  const parts = new Map(
    signature.split(",").map((part): [string, string] => {
      const [name = "", ...value] = part.split("=");
      return [name.trim(), value.join("=").trim()];
    }),
  );
  const [time, hash] = [parts.get("ts"), parts.get("v1")];
  if (!time || !hash) return false;
  const text = `${dataId ? `id:${dataId.toLowerCase()};` : ""}${requestId ? `request-id:${requestId};` : ""}ts:${time};`;
  const expected = Buffer.from(createHmac("sha256", secret).update(text).digest("hex"));
  const received = Buffer.from(hash);
  return expected.length === received.length && timingSafeEqual(expected, received);
}
