import { describe, expect, it } from "vitest";
import {
  footerView,
  rimOutline,
  rimStretch,
  spotAt,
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

describe("opening of the page", () => {
  it("starts with a closed spot and its text hidden", () => {
    expect(spotAt(0, WIDE).opening.size).toBe(0);
    expect(spotAt(0, WIDE).text.shown).toBe(false);
  });

  it("grows one spot until it covers the screen, and then nothing else moves", () => {
    expect(spotAt(0.5, WIDE).opening.size).toBeGreaterThan(0.5);
    for (const screen of [WIDE, PHONE]) {
      expect(spotAt(0.9, screen).opening.size).toBeCloseTo(3.05, 5);
      expect(spotAt(3, screen)).toEqual(spotAt(0.9, screen));
    }
  });

  it("cuts the text with the edge of the spot only while it grows", () => {
    expect(spotAt(0.5, WIDE).text).toEqual({ shown: true, cut: true });
    expect(spotAt(0.95, WIDE).text).toEqual({ shown: true, cut: false });
  });
});

describe("foot of the page", () => {
  it("shows a closed skin", () => {
    const { opening, body } = footerView(WIDE);
    expect(opening.size).toBe(0);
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
