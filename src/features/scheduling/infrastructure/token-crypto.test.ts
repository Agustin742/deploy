import { describe, expect, it } from "vitest";
import { decryptToken, encryptToken } from "./token-crypto";

const SECRET = "a-secret-that-is-at-least-32-characters-long";

describe("token crypto", () => {
  it("round-trips a token", () => {
    const cipher = encryptToken("1//refresh-token", SECRET);
    expect(cipher).toMatch(/^v1\.[\w-]+\.[\w-]+\.[\w-]+$/);
    expect(cipher).not.toContain("refresh-token");
    expect(decryptToken(cipher, SECRET)).toBe("1//refresh-token");
  });

  it("uses a fresh IV every time", () => {
    const a = encryptToken("same", SECRET);
    const b = encryptToken("same", SECRET);
    expect(a).not.toBe(b);
    expect(a.split(".")[1]).not.toBe(b.split(".")[1]);
  });

  it("rejects a wrong secret", () => {
    const cipher = encryptToken("token", SECRET);
    expect(() => decryptToken(cipher, "another-secret-that-is-at-least-32-chars")).toThrow();
  });

  it("rejects a tampered ciphertext, tag or iv", () => {
    const [version, iv, tag, data] = encryptToken("token", SECRET).split(".");
    const flip = (part: string) => (part.startsWith("A") ? "B" : "A") + part.slice(1);
    expect(() => decryptToken([version, iv, tag, flip(data)].join("."), SECRET)).toThrow();
    expect(() => decryptToken([version, iv, flip(tag), data].join("."), SECRET)).toThrow();
    expect(() => decryptToken([version, flip(iv), tag, data].join("."), SECRET)).toThrow();
  });

  it("rejects malformed input and unknown versions", () => {
    expect(() => decryptToken("garbage", SECRET)).toThrow();
    expect(() => decryptToken(encryptToken("t", SECRET).replace("v1.", "v2."), SECRET)).toThrow();
  });
});
