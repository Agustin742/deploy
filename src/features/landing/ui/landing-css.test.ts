import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(__dirname, "landing.css"), "utf8");

describe("landing entrance animations", () => {
  // The server HTML paints first; a class added after hydration would restart these
  // animations and make the first visit look like the page loaded twice.
  it.each([".lp-header", ".lp-word", ".lp-hero-in"])("%s animates from first paint, not after hydration", (target) => {
    const gated = css
      .split("}")
      .map((rule) => rule.split("{")[0])
      .filter((selector) => selector.includes("motion-ready") && selector.includes(target));
    expect(gated).toEqual([]);
  });
});
