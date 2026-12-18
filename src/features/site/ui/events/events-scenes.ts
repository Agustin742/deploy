import { eventRest, EventSteps } from "../../domain/event-steps";
import { clamp, mix } from "../../domain/motion";
import { setFlag, type Box, type Frame, type SceneTools } from "../motion/page-motion";

const CHANGE_SECONDS = 1.3;

export interface EventsState {
  /** Event on screen. */
  index: number;
  /** Light of the skin: it dims while one event gives way to another, and as the last one leaves. */
  light: number;
}

/** The pinned screen where each event takes its turn. The list arrives later than the page, so it is looked up when measuring. */
export function createEventsScenes({ parts, boxOf, still, signal }: SceneTools) {
  let section: HTMLElement | undefined;
  let events: HTMLElement[] = [];
  let dates: HTMLElement[] = [];
  let box: Box = { top: 0, height: 0 };
  let step = 1;
  let steps = new EventSteps(1);
  let shown = -1;
  let sinceChange = Infinity;
  let fingerDown = false;

  const followFinger = (event: TouchEvent) => {
    fingerDown = event.touches.length > 0;
  };
  for (const type of ["touchstart", "touchend", "touchcancel"] as const) {
    window.addEventListener(type, followFinger, { passive: true, signal });
  }

  const show = (index: number) => {
    if (index === shown) return;
    if (shown >= 0) sinceChange = 0;
    shown = index;
    section?.style.setProperty("--chosen", String(index));
    events.forEach((event, i) => setFlag(event, "data-on", i === index));
    dates.forEach((date, i) => {
      if (i === index) date.setAttribute("aria-current", "true");
      else date.removeAttribute("aria-current");
    });
    // Only the row of dates moves, never the page.
    const row = dates[index]?.parentElement;
    if (row) row.scrollTo({ left: dates[index].offsetLeft - row.clientWidth / 2, behavior: "smooth" });
  };

  /** Between gestures only: it never moves the page while the person is scrolling. */
  const settle = () => {
    const rest = fingerDown ? null : steps.restingPlace(step);
    if (rest === null) return;
    window.scrollTo({ top: box.top + rest, behavior: "instant" });
    steps.settleAt(window.scrollY - box.top);
  };

  return {
    measure() {
      const [found] = parts("events");
      const pinned = !!found && !still && getComputedStyle(parts("events-stage")[0]).position === "sticky";
      if (!pinned) {
        section = undefined;
        return;
      }
      if (found !== section) {
        section = found;
        events = parts("event");
        dates = parts("event-date");
        steps = new EventSteps(events.length);
        shown = -1;
      }
      box = boxOf(found);
      step = Math.max(1, (box.height - window.innerHeight) / events.length);
    },
    /** Where the link of a date should land. */
    anchorTop(target: HTMLElement): number | null {
      const index = events.indexOf(target);
      if (!section || index < 0) return null;
      steps.aim(index);
      return box.top + eventRest(index, events.length, step);
    },
    /** `null` when no event is on screen, or when they are plain text one under the other. */
    update({ scroll, dt, height }: Frame): EventsState | null {
      if (!section || scroll > box.top + box.height) return null;
      show(steps.pick(scroll - box.top, dt, step, height));
      settle();
      sinceChange += dt;
      const leaving = Math.max(0, scroll - (box.top + box.height - height)) / height;
      const dim = sinceChange < CHANGE_SECONDS ? 1 - 0.6 * Math.sin((Math.PI * sinceChange) / CHANGE_SECONDS) : 1;
      return { index: shown, light: mix(1, 0, clamp(leaving / 0.42)) * dim };
    },
  };
}
