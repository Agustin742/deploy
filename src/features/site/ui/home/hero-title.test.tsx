// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HeroTitle } from "./hero-title";

interface FakeAnimation {
  element: Element;
  /** The animation ends invisible and stays so until someone cancels it. */
  hides: boolean;
  end(): void;
}

let running: FakeAnimation[] = [];

/** jsdom has no animations: these end when the test says so. */
function animate(this: Element, frames: { opacity: number[] }, { fill }: KeyframeAnimationOptions) {
  let end = () => {};
  let fail = () => {};
  const finished = new Promise<void>((resolve, reject) => {
    end = resolve;
    fail = () => reject(new Error("cancelled"));
  });
  finished.catch(() => undefined);
  const animation: FakeAnimation = { element: this, hides: fill === "forwards" && frames.opacity.at(-1) === 0, end };
  running.push(animation);
  const cancel = () => {
    running = running.filter((other) => other !== animation);
    fail();
  };
  return Object.assign(animation, { finished, cancel });
}

const endAnimations = () => act(async () => running.forEach(({ end }) => end()));
const hidden = () => running.filter(({ hides }) => hides).map(({ element }) => element);
const title = () => screen.getByRole("heading", { level: 1 });
const need = (name: string) => screen.getByRole("link", { name });
const enter = (name: string) => fireEvent.pointerOver(need(name), { pointerType: "mouse" });
const leave = () => fireEvent.pointerOut(screen.getByRole("navigation"), { pointerType: "mouse", relatedTarget: document.body });

beforeEach(() => {
  running = [];
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  Object.assign(Element.prototype, {
    animate,
    getAnimations(this: Element) {
      return running.filter(({ element }) => element === this);
    },
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(Element.prototype, "animate");
  Reflect.deleteProperty(Element.prototype, "getAnimations");
});

describe("HeroTitle", () => {
  it("writes the service of the link under the pointer, and the name again when the pointer leaves", async () => {
    render(<HeroTitle />);
    enter("Tengo un negocio");
    await endAnimations();
    expect(title().textContent?.trim()).toBe("Deploy Your Business");
    expect(hidden()).toEqual([]);
    leave();
    await endAnimations();
    expect(title().textContent?.trim()).toBe("Diseñamos nuevas posibilidades.");
    expect(hidden()).toEqual([]);
  });

  it("shows the name again when the pointer only crosses a link, before the title has changed", async () => {
    render(<HeroTitle />);
    enter("Tengo un negocio");
    leave();
    expect(hidden()).not.toEqual([]);
    await endAnimations();
    expect(title().textContent?.trim()).toBe("Diseñamos nuevas posibilidades.");
    expect(hidden()).toEqual([]);
  });
});
