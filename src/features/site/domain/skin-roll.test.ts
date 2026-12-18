import { describe, expect, it } from "vitest";
import {
  edgeLine,
  edgeWave,
  isCoralAtCentre,
  rollAt,
  rollEdgeX,
  ROLL_WINDOWS,
  sayingPhase,
  uncoversNight,
} from "./skin-roll";

describe("rolls of skin", () => {
  it("has not started before the first window", () => {
    expect(rollAt(0)).toEqual({ index: -1, progress: 0 });
    expect(rollAt(ROLL_WINDOWS[0].start)).toEqual({ index: -1, progress: 0 });
  });

  it("moves through a window and stays at its end until the next one starts", () => {
    const { start, end } = ROLL_WINDOWS[1];
    const middle = rollAt((start + end) / 2);
    expect(middle.index).toBe(1);
    expect(middle.progress).toBeCloseTo(0.5);
    expect(rollAt(end + 0.1)).toEqual({ index: 1, progress: 1 });
    expect(rollAt(ROLL_WINDOWS[2].start + 0.01).index).toBe(2);
  });

  it("keeps the last roll finished after the last window", () => {
    expect(rollAt(50)).toEqual({ index: ROLL_WINDOWS.length - 1, progress: 1 });
  });

  it("uncovers coral on even rolls and night on odd ones", () => {
    expect([0, 1, 2, 3].map(uncoversNight)).toEqual([false, true, false, true]);
  });

  it("tells the colour in the middle of the screen once the edge has passed it", () => {
    expect(isCoralAtCentre({ index: -1, progress: 0 })).toBe(false);
    expect(isCoralAtCentre({ index: 0, progress: 0.2 })).toBe(false);
    expect(isCoralAtCentre({ index: 0, progress: 0.8 })).toBe(true);
    expect(isCoralAtCentre({ index: 1, progress: 0.2 })).toBe(true);
    expect(isCoralAtCentre({ index: 1, progress: 0.8 })).toBe(false);
  });
});

describe("the edge of a roll", () => {
  it("goes from beyond the right side to beyond the left side", () => {
    expect(rollEdgeX(0.7, 0.36, 0)).toBeCloseTo(0.7 + 0.08 + 0.36);
    expect(rollEdgeX(0.7, 0.36, 1)).toBeCloseTo(-0.7 - 0.08);
  });

  it("is a sum of two waves that drift with time", () => {
    expect(edgeWave(0, 0)).toBeCloseTo(0.045 * Math.sin(1));
    expect(edgeWave(0.3, 2)).toBeCloseTo(0.045 * Math.sin(4 * 0.3 + 2 * 0.3 + 1) + 0.022 * Math.sin(9 * 0.3 - 2 * 0.2));
  });

  it("is drawn from the top of the screen to the bottom", () => {
    const points = edgeLine(0, 0, { unit: 800, halfWidth: 1, halfHeight: 0.5, seconds: 0 });
    expect(points).toHaveLength(17);
    expect(points[0].y).toBeCloseTo(0);
    expect(points[16].y).toBeCloseTo(800);
    expect(points[8].x).toBeCloseTo((1 + edgeWave(0, 0)) * 800);
  });

  it("moves sideways with the shift of the edge", () => {
    const space = { unit: 100, halfWidth: 1, halfHeight: 1, seconds: 0 };
    const [plain] = edgeLine(0.2, 0, space);
    const [shifted] = edgeLine(0.2, -0.3, space);
    expect(plain.x - shifted.x).toBeCloseTo(30);
  });
});

describe("the thoughts of the opening", () => {
  it("shows the thought a roll uncovers and keeps the previous one until the roll has crossed", () => {
    expect(sayingPhase(0, { index: 0, progress: 0 })).toBe("hidden");
    expect(sayingPhase(0, { index: 0, progress: 0.4 })).toBe("arriving");
    expect(sayingPhase(0, { index: 1, progress: 0.4 })).toBe("leaving");
    expect(sayingPhase(0, { index: 1, progress: 1 })).toBe("hidden");
    expect(sayingPhase(3, { index: 1, progress: 0.4 })).toBe("hidden");
  });
});
