import { describe, expect, it } from "vitest";
import {
  footerView,
  NO_OPENING,
  rimOutline,
  rimStretch,
  skinPanAt,
  stepsAt,
  stepTextWidth,
  toolScreenAt,
  type ScreenShape,
} from "./career-steps";

const WIDE: ScreenShape = { halfWidth: 0.8, halfHeight: 0.5, narrow: false };
const PHONE: ScreenShape = { halfWidth: 0.43, halfHeight: 0.94, narrow: true };

describe("edge of an opening", () => {
  it("is a circle that breathes: the same at a turn and different from its radius", () => {
    expect(rimStretch(1.3, 4)).toBeCloseTo(rimStretch(1.3 + 2 * Math.PI, 4), 10);
    expect(rimStretch(0, 0)).not.toBe(1);
  });

  it("is written as a polygon of 48 points around the centre", () => {
    const outline = rimOutline(100, 500, 300, 0);
    expect(outline.startsWith("polygon(")).toBe(true);
    expect(outline.split("px").length - 1).toBe(96);
    const [firstX] = outline.slice("polygon(".length).split("px");
    expect(Number(firstX)).toBeCloseTo(500 + 100 * rimStretch(0, 0), 1);
  });
});

describe("hero openings", () => {
  it("starts with one small spot and nothing behind it", () => {
    const start = stepsAt(0, WIDE);
    expect(start.openings[0].size).toBe(0);
    expect(start.openings[1]).toEqual(NO_OPENING);
    expect(start.steps.every((step) => !step.shown)).toBe(true);
    expect(start.light).toBe(1);
  });

  it("grows the spot until it covers the screen, then opens the first step", () => {
    expect(stepsAt(0.5, WIDE).openings[0].size).toBeGreaterThan(0.5);
    expect(stepsAt(1, WIDE).openings[0].size).toBeCloseTo(3.05, 5);
    expect(stepsAt(1.45, WIDE).openings[0].size).toBeCloseTo(0.43, 5);
    expect(stepsAt(1.45, PHONE).openings[0].size).toBeCloseTo(0.425, 5);
  });

  it("shows one step after the other and never the three at once", () => {
    const shownAt = (screens: number) => stepsAt(screens, WIDE).steps.map((step) => step.shown);
    expect(shownAt(1.5)).toEqual([true, false, false]);
    expect(shownAt(1.9)).toEqual([true, true, false]);
    expect(shownAt(2.3)).toEqual([false, true, false]);
    expect(shownAt(2.9)).toEqual([false, false, true]);
    expect(shownAt(3.5)).toEqual([false, false, false]);
  });

  it("hands the shader the two openings that are moving", () => {
    expect(stepsAt(1.5, WIDE).openings[1]).toEqual(stepsAt(1.5, WIDE).steps[1].opening);
    expect(stepsAt(2.5, WIDE).openings).toEqual([stepsAt(2.5, WIDE).steps[1].opening, stepsAt(2.5, WIDE).steps[2].opening]);
  });

  it("covers the whole screen with skin once the steps begin, and lets it go at the end", () => {
    expect(stepsAt(0.2, WIDE).body[2]).toBeLessThan(WIDE.halfWidth);
    expect(stepsAt(1, WIDE).body[2]).toBeGreaterThan(WIDE.halfWidth);
    expect(stepsAt(3, WIDE).light).toBe(1);
    expect(stepsAt(3.6, WIDE).light).toBe(0);
  });

  it("keeps the text of the first spot inside it only while the spot grows", () => {
    expect(stepsAt(0, WIDE).firstText.shown).toBe(false);
    expect(stepsAt(0.5, WIDE).firstText).toEqual({ shown: true, opacity: 1, cut: true });
    expect(stepsAt(0.95, WIDE).firstText.cut).toBe(false);
    expect(stepsAt(1.45, WIDE).firstText.shown).toBe(false);
  });

  it("places the steps one above the other on a phone", () => {
    const xs = stepsAt(2.5, PHONE).steps.map((step) => step.opening.x);
    expect(xs).toEqual([0, 0, 0]);
  });

  it("sizes the text of a step by the opening that holds it", () => {
    expect(stepTextWidth(900, false)).toBeCloseTo(0.43 * 900 * 1.36, 5);
    expect(stepTextWidth(448, true)).toBeLessThan(stepTextWidth(448, false));
  });

  it("drifts the skin a little while the steps go by, and no more than that", () => {
    expect(skinPanAt(0)[0]).toBe(2.1);
    expect(skinPanAt(9)[0]).toBeCloseTo(2.1 + 2.5 * 0.12, 5);
  });
});

describe("foot of the page", () => {
  it("shows a closed skin: no opening has any size", () => {
    const { openings, body } = footerView(WIDE);
    expect(openings[0].size).toBe(0);
    expect(openings[1]).toEqual(NO_OPENING);
    expect(body[2]).toBeCloseTo(WIDE.halfWidth * 0.62, 5);
  });
});

describe("sheets of the tool", () => {
  const tops = [1000, 1700, 2400, 3100];

  it("lights none before the section and then each sheet as it comes up", () => {
    expect(toolScreenAt(0, tops, 900)).toBeNull();
    expect(toolScreenAt(400, tops, 900)).toBe(0);
    expect(toolScreenAt(1500, tops, 900)).toBe(1);
    expect(toolScreenAt(9000, tops, 900)).toBe(3);
  });
});
