import { describe, expect, it } from "vitest";
import { SITE_SERVICES, toneOfPath } from "./services";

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
    expect(toneOfPath("/equipos-ia")).toBeNull();
  });

  it("knows the skin of each page, and that the tool is not part of the site", () => {
    expect(toneOfPath("/")).toBe("blue");
    expect(toneOfPath("/negocios")).toBe("lime");
    expect(toneOfPath("/app")).toBeNull();
    expect(toneOfPath("/eventos")).toBe("blue");
  });
});
