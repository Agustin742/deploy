import { describe, expect, it } from "vitest";
import { AGUSTIN, countedValue, FRANCISCA, isFigure } from "./people";

describe("countedValue", () => {
  it("ends exactly on the written value", () => {
    for (const { value } of [...FRANCISCA.facts, ...AGUSTIN.facts]) expect(countedValue(value, 1)).toBe(value);
  });

  it("counts the figure and keeps what is around it", () => {
    expect(countedValue("+200", 0)).toBe("+0");
    expect(countedValue("606.590", 0.5)).toBe("303.295");
  });

  it("leaves words alone", () => {
    expect(countedValue("ACT", 0)).toBe("ACT");
    expect(countedValue("Por qué", 0)).toBe("Por qué");
    expect(isFigure("ACT")).toBe(false);
    expect(isFigure("+200")).toBe(true);
  });
});
