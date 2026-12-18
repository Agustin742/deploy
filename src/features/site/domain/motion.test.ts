import { describe, expect, it } from "vitest";
import { clamp, mix, progressAlong, smooth, Spring } from "./motion";

describe("motion math", () => {
  it("keeps values inside their limits", () => {
    expect([clamp(-1), clamp(0.4), clamp(3), clamp(9, 2, 5)]).toEqual([0, 0.4, 1, 5]);
  });

  it("eases without moving the ends or the middle", () => {
    expect([smooth(0), smooth(0.5), smooth(1)]).toEqual([0, 0.5, 1]);
    expect(smooth(0.1)).toBeLessThan(0.1);
  });

  it("mixes two values and measures progress along a stretch", () => {
    expect(mix(10, 20, 0.25)).toBe(12.5);
    expect([progressAlong(50, 100, 200), progressAlong(200, 100, 200), progressAlong(900, 100, 200)]).toEqual([0, 0.5, 1]);
    expect(progressAlong(5, 5, 0)).toBe(0);
  });
});

describe("Spring", () => {
  it("settles on its target without passing it", () => {
    const spring = new Spring(0);
    spring.target = 100;
    let highest = 0;
    for (let i = 0; i < 180; i++) highest = Math.max(highest, spring.advance(1 / 60));
    expect(spring.value).toBeCloseTo(100, 1);
    expect(highest).toBeLessThan(100.5);
  });

  it("stays stable when a frame arrives very late", () => {
    const spring = new Spring(0);
    spring.target = 100;
    expect(spring.advance(0.5)).toBeLessThan(101);
  });

  it("jumps without keeping speed", () => {
    const spring = new Spring(0);
    spring.target = 100;
    spring.advance(0.05);
    spring.jumpTo(40);
    expect(spring.advance(0.1)).toBe(40);
  });
});
