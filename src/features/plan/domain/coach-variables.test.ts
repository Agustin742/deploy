import { describe, expect, it } from "vitest";
import { MAX_VARIABLE_NAME, validateVariableName, withCoachVariables } from "./coach-variables";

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
