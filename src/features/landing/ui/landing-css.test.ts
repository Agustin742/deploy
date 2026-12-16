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

describe("events banner", () => {
  // A transform or filter on the link shrinks its ::after to the button, and the cursor flickers on hover.
  it.each(["", ":hover", ":active"])("keeps the whole box as one hit area (link%s)", (state) => {
    const rule = css.split("}").find((r) => r.split("{")[0].includes(`.lp-invite .btn${state}`) && r.includes("filter: none"));
    expect(rule).toContain("transform: none");
  });
});
