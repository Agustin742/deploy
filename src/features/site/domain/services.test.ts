import { describe, expect, it } from "vitest";
import { SITE_SERVICES } from "./services";

describe("site services", () => {
  it("gives every service its own page and its own skin", () => {
    expect(new Set(SITE_SERVICES.map((s) => s.path)).size).toBe(SITE_SERVICES.length);
    expect(new Set(SITE_SERVICES.map((s) => s.tone)).size).toBe(SITE_SERVICES.length);
  });

  it("offers three services: the training for teams is part of Deploy Your Business", () => {
    expect(SITE_SERVICES.map(({ id, tone }) => [id, tone])).toEqual([
      ["business", "lime"],
      ["career", "blue"],
      ["yourself", "pale"],
    ]);
  });
});
