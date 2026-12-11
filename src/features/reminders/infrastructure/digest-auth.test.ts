import { describe, expect, it } from "vitest";
import { isCronAuthorized, signUnsubscribe, verifyUnsubscribe } from "./digest-auth";

const secret = "s".repeat(32);

describe("unsubscribe token", () => {
  it("verifies a token signed for the same member", () => {
    expect(verifyUnsubscribe("u1", signUnsubscribe("u1", secret), secret)).toBe(true);
  });

  it("rejects a token for another member, another secret, or garbage", () => {
    const token = signUnsubscribe("u1", secret);
    expect(verifyUnsubscribe("u2", token, secret)).toBe(false);
    expect(verifyUnsubscribe("u1", token, "x".repeat(32))).toBe(false);
    expect(verifyUnsubscribe("u1", "", secret)).toBe(false);
    expect(verifyUnsubscribe("u1", "not-a-token", secret)).toBe(false);
  });
});

describe("isCronAuthorized", () => {
  it("accepts only the bearer secret", () => {
    expect(isCronAuthorized(`Bearer ${secret}`, secret)).toBe(true);
    expect(isCronAuthorized(`Bearer ${secret}x`, secret)).toBe(false);
    expect(isCronAuthorized(secret, secret)).toBe(false);
    expect(isCronAuthorized(null, secret)).toBe(false);
  });

  it("refuses every call while the secret is missing or short", () => {
    expect(isCronAuthorized("Bearer ", "")).toBe(false);
    expect(isCronAuthorized("Bearer short", "short")).toBe(false);
  });
});
