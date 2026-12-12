import { describe, expect, it } from "vitest";
import { MAX_EXAMPLE, MAX_VARIABLE_NAME, validateExample, validateVariableName, withCoachVariables } from "./coach-variables";

describe("validateVariableName", () => {
  it("trims and collapses spaces", () => {
    expect(validateVariableName("  Inglés   para entrevistas ", [])).toBe("Inglés para entrevistas");
  });

  it("refuses empty, too long and non-text names", () => {
    expect(validateVariableName("   ", [])).toBe("invalid");
    expect(validateVariableName("x".repeat(MAX_VARIABLE_NAME + 1), [])).toBe("invalid");
    expect(validateVariableName(42, [])).toBe("invalid");
  });

  it("refuses a base variable or one the companion already has, ignoring case", () => {
    expect(validateVariableName("mejora continua", [])).toBe("duplicate");
    expect(validateVariableName("INGLÉS", ["Inglés"])).toBe("duplicate");
  });
});

describe("withCoachVariables", () => {
  it("adds the companion's variables after the program ones, once", () => {
    expect(withCoachVariables(["Mejora continua"], ["Inglés", "Mejora continua"])).toEqual(["Mejora continua", "Inglés"]);
  });
});

describe("validateExample", () => {
  it("is optional, trimmed and limited", () => {
    expect(validateExample(undefined)).toBe("");
    expect(validateExample("  Practicar 20 minutos   por día ")).toBe("Practicar 20 minutos por día");
    expect(validateExample("x".repeat(MAX_EXAMPLE + 1))).toBe("invalid");
    expect(validateExample(3)).toBe("invalid");
  });
});
