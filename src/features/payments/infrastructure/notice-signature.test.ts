import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { isSignedNotice } from "./notice-signature";

const secret = "s".repeat(64);
const sign = (text: string, key = secret) => createHmac("sha256", key).update(text).digest("hex");
const notice = { dataId: "195781137553", requestId: "req-1", signature: `ts=1704908010,v1=${sign("id:195781137553;request-id:req-1;ts:1704908010;")}` };

describe("notice signature", () => {
  it("accepts what Mercado Pago signed", () => {
    expect(isSignedNotice(notice, secret)).toBe(true);
    const letters = { ...notice, dataId: "ABC1", signature: `ts=1, v1=${sign("id:abc1;request-id:req-1;ts:1;")}` };
    expect(isSignedNotice(letters, secret)).toBe(true);
  });

  it("refuses another payment, request, time or key", () => {
    expect(isSignedNotice({ ...notice, dataId: "2" }, secret)).toBe(false);
    expect(isSignedNotice({ ...notice, requestId: "req-2" }, secret)).toBe(false);
    expect(isSignedNotice({ ...notice, signature: notice.signature.replace("ts=17", "ts=18") }, secret)).toBe(false);
    expect(isSignedNotice(notice, "x".repeat(64))).toBe(false);
  });

  it("refuses a missing or broken signature, and everything without a secret", () => {
    for (const signature of [null, "", "v1=abc", "ts=1704908010", "nonsense"]) expect(isSignedNotice({ ...notice, signature }, secret)).toBe(false);
    expect(isSignedNotice(notice, undefined)).toBe(false);
    expect(isSignedNotice(notice, "")).toBe(false);
  });
});
