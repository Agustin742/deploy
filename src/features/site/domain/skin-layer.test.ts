import { describe, expect, it } from "vitest";
import { placeLayer } from "./skin-layer";

const screen = { height: 800, unit: 800 };

describe("placeLayer", () => {
  it("fills the screen when the section is right there", () => {
    expect(placeLayer({ top: 1000, height: 800 }, 1000, screen)).toEqual({ top: 0, bottom: 800, lift: 0 });
  });

  it("goes up with the page, and is cut where its section ends", () => {
    expect(placeLayer({ top: 1000, height: 800 }, 1200, screen)).toEqual({ top: 0, bottom: 600, lift: 0.25 });
  });

  it("comes in from below with its section", () => {
    expect(placeLayer({ top: 1000, height: 800 }, 600, screen)).toEqual({ top: 400, bottom: 800, lift: -0.5 });
  });

  it("stays while its section is pinned, and leaves with the end of it", () => {
    const pinned = { top: 1000, height: 2400 };
    expect(placeLayer(pinned, 800, screen, true)).toEqual({ top: 200, bottom: 800, lift: -0.25 });
    expect(placeLayer(pinned, 2000, screen, true)).toEqual({ top: 0, bottom: 800, lift: 0 });
    expect(placeLayer(pinned, 2800, screen, true)).toEqual({ top: 0, bottom: 600, lift: 0.25 });
  });

  it("is not painted when its section is out of the screen", () => {
    expect(placeLayer({ top: 1000, height: 800 }, 200, screen)).toBeNull();
    expect(placeLayer({ top: 1000, height: 800 }, 1800, screen)).toBeNull();
  });
});
