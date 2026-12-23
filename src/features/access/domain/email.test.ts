import { describe, expect, it } from "vitest";
import { isValidEmail, normalizeEmail, parseEmailList } from "./email";

describe("email", () => {
  it("normalizes by trimming and lowercasing", () => {
    expect(normalizeEmail("  Ana@Example.COM ")).toBe("ana@example.com");
  });

  it("validates the basic shape", () => {
    expect(isValidEmail("ana@example.com")).toBe(true);
    expect(isValidEmail(" Ana@Example.com ")).toBe(true);
    for (const bad of ["", "ana", "ana@", "@example.com", "ana@example", "a b@example.com", "ana@@example.com"]) {
      expect(isValidEmail(bad)).toBe(false);
    }
    expect(isValidEmail(`${"a".repeat(250)}@example.com`)).toBe(false);
  });

  it("refuses lookalikes the database would take for another address", () => {
    for (const bad of ["fr\u00e1n@example.com", "fran\u200b@example.com", "fran@ex\u00e1mple.com", "fran\u0301@example.com", "fran\u0000@example.com"]) {
      expect(isValidEmail(bad)).toBe(false);
    }
    expect(isValidEmail("ana.o'neil+trabajo@example.com")).toBe(true);
  });

  it("parses a separated list, normalized and de-duplicated", () => {
    expect(parseEmailList(" A@x.com, b@x.com;a@X.com\n")).toEqual(["a@x.com", "b@x.com"]);
    expect(parseEmailList(undefined)).toEqual([]);
    expect(parseEmailList("")).toEqual([]);
  });
});
