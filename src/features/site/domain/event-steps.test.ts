import { describe, expect, it } from "vitest";
import { eventRest, EventSteps } from "./event-steps";

const STEP = 700;
const SCREEN = 900;
const FRAME = 1 / 60;

/** Scrolls like a person: in pieces, then lets go, and the page settles. */
function gesture(steps: EventSteps, from: number, distance: number): number {
  const pieces = 12;
  for (let i = 1; i <= pieces; i++) steps.pick(from + (distance * i) / pieces, FRAME, STEP, SCREEN);
  for (let i = 0; i < 20; i++) steps.pick(from + distance, FRAME, STEP, SCREEN);
  const rest = steps.restingPlace(STEP);
  if (rest === null) return from + distance;
  steps.settleAt(rest);
  return rest;
}

const started = (count: number) => {
  const steps = new EventSteps(count);
  steps.pick(0, FRAME, STEP, SCREEN);
  return steps;
};

describe("EventSteps", () => {
  it.each([40, 100, 400, 700])("changes one event per gesture of %i px, down and up", (distance) => {
    const steps = started(4);
    let scroll = 0;
    for (const expected of [1, 2, 3]) {
      scroll = gesture(steps, scroll, distance);
      expect(steps.current).toBe(expected);
    }
    for (const expected of [2, 1, 0]) {
      scroll = gesture(steps, scroll, -distance);
      expect(steps.current).toBe(expected);
    }
    expect(scroll).toBe(0);
  });

  it("lets go of the page after the last event", () => {
    const steps = started(2);
    const atLast = gesture(steps, 0, 100);
    expect(atLast).toBe(eventRest(1, 2, STEP));
    const after = gesture(steps, atLast, 300);
    expect(after).toBe(atLast + 300);
    expect(steps.current).toBe(1);
  });

  it("goes straight to the event of the date that was pressed", () => {
    const steps = started(4);
    steps.aim(3);
    expect(steps.pick(500, FRAME, STEP, SCREEN)).toBe(3);
    expect(steps.pick(eventRest(3, 4, STEP), FRAME, STEP, SCREEN)).toBe(3);
    expect(steps.restingPlace(STEP)).toBeNull();
  });

  it("never moves the page with a single event", () => {
    const steps = started(1);
    expect(gesture(steps, 0, 200)).toBe(200);
    expect(steps.current).toBe(0);
  });
});
