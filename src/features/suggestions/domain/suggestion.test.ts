import { describe, expect, it } from "vitest";
import { MAX_SUGGESTION, validateSuggestion } from "./suggestion";

describe("validateSuggestion", () => {
  it("keeps the trimmed text", () => {
    expect(validateSuggestion("  Un foro para compartir entrevistas  ")).toBe("Un foro para compartir entrevistas");
  });

  it("rejects empty, blank, non-text and too long suggestions", () => {
    expect(validateSuggestion("")).toBe("invalid");
    expect(validateSuggestion("   ")).toBe("invalid");
    expect(validateSuggestion(42)).toBe("invalid");
    expect(validateSuggestion("a".repeat(MAX_SUGGESTION + 1))).toBe("invalid");
    expect(validateSuggestion("a".repeat(MAX_SUGGESTION))).toBe("a".repeat(MAX_SUGGESTION));
  });
});
