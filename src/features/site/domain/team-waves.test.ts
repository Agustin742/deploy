import { describe, expect, it } from "vitest";
import { CREST_SEGMENTS, crestPoints, waveEdge } from "./team-waves";

describe("waveEdge", () => {
  it("is flat for the first wave at the start", () => {
    expect(waveEdge(0, 0, 0)).toBe(0);
  });

  it("adds the three ripples of a wave", () => {
    const x = 0.3;
    const seconds = 2;
    const index = 1;
    const expected =
      0.042 * Math.sin(4.3 * x + seconds * 0.8 + index * 2.1) +
      0.022 * Math.sin(9.7 * x - seconds * 1.1 + index * 1.3) +
      0.011 * Math.sin(17 * x + seconds * 1.6 + index);
    expect(waveEdge(x, index, seconds)).toBeCloseTo(expected, 12);
  });

  it("moves with time", () => {
    expect(waveEdge(0.2, 2, 0)).not.toBeCloseTo(waveEdge(0.2, 2, 1.5), 3);
  });
});

describe("crestPoints", () => {
  it("runs from the left edge of the screen to the right edge", () => {
    const points = crestPoints(0, 0.1, 0, 0.8);
    expect(points).toHaveLength(CREST_SEGMENTS + 1);
    expect(points[0].x).toBeCloseTo(-0.8, 12);
    expect(points[CREST_SEGMENTS].x).toBeCloseTo(0.8, 12);
  });

  it("rides on the level of the wave", () => {
    const [first] = crestPoints(1, 0.5, 3, 1);
    expect(first.y).toBeCloseTo(0.5 + waveEdge(-1, 1, 3), 12);
  });
});
