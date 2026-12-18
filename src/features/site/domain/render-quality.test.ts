import { describe, expect, it } from "vitest";
import { RenderQuality } from "./render-quality";

const run = (quality: RenderQuality, frameMs: number, frames: number) => {
  for (let i = 0; i < frames; i++) quality.report(frameMs);
};

describe("RenderQuality", () => {
  it("keeps full resolution on a device that keeps up", () => {
    const quality = new RenderQuality();
    run(quality, 16.7, 500);
    expect(quality.scale).toBe(1);
  });

  it("lowers the resolution on a slow device, down to its minimum", () => {
    const quality = new RenderQuality(0.6);
    run(quality, 30, 24);
    expect(quality.scale).toBeCloseTo(0.82);
    run(quality, 30, 500);
    expect(quality.scale).toBe(0.6);
  });

  it("forgives a few late frames", () => {
    const quality = new RenderQuality();
    run(quality, 40, 4);
    run(quality, 16, 20);
    expect(quality.scale).toBe(1);
  });
});
