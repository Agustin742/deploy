import { describe, expect, it } from "vitest";
import { ReadingStop } from "./reading-stop";

const AT = 700;
const started = () => {
  const stop = new ReadingStop();
  stop.update({ now: 0, scroll: 0, trail: 0, at: AT });
  return stop;
};

describe("ReadingStop", () => {
  it("holds a strong gesture until the movement has arrived and been seen, and then lets go on", () => {
    const stop = started();
    stop.push(100, true);
    expect(stop.update({ now: 116, scroll: 2400, trail: 60, at: AT })).toBe(AT);
    expect(stop.update({ now: 600, scroll: AT, trail: 500, at: AT })).toBe(AT);
    expect(stop.update({ now: 900, scroll: AT, trail: 690, at: AT })).toBe(AT);
    expect(stop.update({ now: 1300, scroll: AT, trail: 700, at: AT })).toBeNull();
    stop.push(1400, true);
    expect(stop.update({ now: 1416, scroll: 1500, trail: 720, at: AT })).toBeNull();
  });

  it("waits for the end of the gesture, but never for too long", () => {
    const stop = started();
    stop.push(100, true);
    stop.update({ now: 110, scroll: 900, trail: 700, at: AT });
    stop.push(1000, true);
    expect(stop.update({ now: 1010, scroll: AT, trail: AT, at: AT })).toBe(AT);
    stop.push(2600, true);
    expect(stop.update({ now: 2610, scroll: AT, trail: AT, at: AT })).toBeNull();
  });

  it("lets go at once when the hand goes back up", () => {
    const stop = started();
    stop.push(100, true);
    expect(stop.update({ now: 110, scroll: 900, trail: 0, at: AT })).toBe(AT);
    stop.push(150, false);
    expect(stop.update({ now: 160, scroll: 650, trail: 300, at: AT })).toBeNull();
  });

  it("does not stop a link, nor a page that opens further down", () => {
    const stop = started();
    stop.push(100, true);
    stop.release();
    expect(stop.update({ now: 200, scroll: 5000, trail: 0, at: AT })).toBeNull();

    const further = new ReadingStop();
    further.push(0, true);
    expect(further.update({ now: 10, scroll: 3000, trail: 3000, at: AT })).toBeNull();
  });

  it("stops again after going back to the top", () => {
    const stop = started();
    stop.release();
    stop.update({ now: 200, scroll: 5000, trail: 5000, at: AT });
    stop.update({ now: 5000, scroll: 0, trail: 0, at: AT });
    stop.push(5100, true);
    expect(stop.update({ now: 5110, scroll: 900, trail: 0, at: AT })).toBe(AT);
  });
});
