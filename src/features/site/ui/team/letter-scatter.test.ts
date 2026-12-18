import { describe, expect, it } from "vitest";
import { scatterOf, scatterTransform } from "./letter-scatter";

describe("scatterOf", () => {
  it("gives every letter its own place, always the same", () => {
    const offsets = scatterOf(5);
    expect(offsets).toHaveLength(5);
    expect(offsets).toEqual(scatterOf(5));
  });

  it("spreads the letters evenly around the centre of the word", () => {
    const offsets = scatterOf(3);
    expect(offsets[0].x).toBeCloseTo(-0.16, 12);
    expect(offsets[1].x).toBeCloseTo(0, 12);
    expect(offsets[2].x).toBeCloseTo(0.16, 12);
  });
});

describe("scatterTransform", () => {
  const offset = { x: 0.16, y: -0.5, turn: 10 };

  it("leaves no transform on a letter that has arrived", () => {
    expect(scatterTransform(offset, 0, 100)).toBe("");
  });

  it("scales the distance with the font size and the apartness", () => {
    expect(scatterTransform(offset, 0.5, 100)).toBe("translate(8.0px,-25.0px) rotate(5.00deg)");
  });
});
