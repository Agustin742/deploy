// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { withViewTransition } from "./view-transition";

type Doc = Document & { startViewTransition?: (cb: () => void) => unknown };
const doc = document as Doc;
const reduceMotion = (reduce: boolean) => {
  window.matchMedia = vi.fn().mockReturnValue({ matches: reduce }) as unknown as typeof window.matchMedia;
};

afterEach(() => {
  delete (doc as { startViewTransition?: unknown }).startViewTransition;
});

describe("withViewTransition", () => {
  it("animates the change when the browser can and motion is welcome", async () => {
    reduceMotion(false);
    doc.startViewTransition = vi.fn((cb: () => void) => {
      cb();
      return { finished: Promise.resolve() };
    }) as never;
    const update = vi.fn();
    await withViewTransition(update);
    expect(doc.startViewTransition).toHaveBeenCalledOnce();
    expect(update).toHaveBeenCalledOnce();
  });

  it("changes at once when the person asks for reduced motion", () => {
    reduceMotion(true);
    doc.startViewTransition = vi.fn() as never;
    const update = vi.fn();
    withViewTransition(update);
    expect(doc.startViewTransition).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledOnce();
  });

  it("changes at once when the browser has no view transitions", () => {
    reduceMotion(false);
    const update = vi.fn();
    withViewTransition(update);
    expect(update).toHaveBeenCalledOnce();
  });
});
