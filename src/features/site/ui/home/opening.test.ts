// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { isOpening, OPENING_SCRIPT } from "./opening";

const load = (reducedMotion: boolean) => {
  vi.stubGlobal("matchMedia", () => ({ matches: reducedMotion }));
  window.eval(OPENING_SCRIPT);
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute("data-site-opening");
});

it("shows the title by itself when the page is slow to start, instead of leaving the screen empty", () => {
  load(false);
  expect(isOpening()).toBe(true);
  vi.advanceTimersByTime(2500);
  expect(isOpening()).toBe(false);
});

it("has no opening for whoever asked for less movement", () => {
  load(true);
  expect(isOpening()).toBe(false);
});
