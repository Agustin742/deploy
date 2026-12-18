import { eventRest, EventSteps } from "../../domain/event-steps";
import type { LeafKind } from "../../domain/paper/leaf-kinds";
import type { SectionTone } from "../../domain/tones";
import { setFlag, type Box, type Frame, type SceneTools } from "../motion/page-motion";
import { createAlmanac, type Almanac } from "./almanac";

/** Colour of the wall behind each kind of leaf. */
const WALLS: Record<LeafKind, SectionTone> = { classic: "blue", airmail: "coral", squared: "lime", frog: "paper" };
const EMPTY_WALL: SectionTone = "paper";

/** The pinned wall with the calendar: each gesture takes one leaf off. The list arrives later than the page, so it is looked up when measuring. */
export function createEventsScenes(tools: SceneTools) {
  const { parts, boxOf, still, signal } = tools;
  let section: HTMLElement | undefined;
  let events: HTMLElement[] = [];
  let dates: HTMLElement[] = [];
  let box: Box = { top: 0, height: 0 };
  let step = 1;
  let steps = new EventSteps(1);
  let shown = -1;
  let almanac: Almanac | null = null;
  let wall = EMPTY_WALL;
  let fingerDown = false;

  const followFinger = (event: TouchEvent) => {
    fingerDown = event.touches.length > 0;
  };
  for (const type of ["touchstart", "touchend", "touchcancel"] as const) {
    window.addEventListener(type, followFinger, { passive: true, signal });
  }

  const show = (index: number) => {
    if (index === shown) return;
    shown = index;
    wall = WALLS[events[index].dataset.kind as LeafKind] ?? EMPTY_WALL;
    if (section) section.dataset.wall = wall;
    almanac?.show(index);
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

  const goTo = (index: number) => {
    steps.aim(index);
    window.scrollTo({ top: box.top + eventRest(index, events.length, step), behavior: "instant" });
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
        almanac?.dispose();
        almanac = createAlmanac(tools, events.filter(({ dataset }) => dataset.kind), () => goTo(shown + 1));
        // Without the calendar, the events are read one under the other.
        if (!almanac) {
          setFlag(found, "data-plain", true);
          section = undefined;
          return;
        }
        shown = -1;
      }
      box = boxOf(found);
      almanac?.measure();
      step = Math.max(1, (box.height - window.innerHeight) / events.length);
    },
    /** Where the link of a date should land. */
    anchorTop(target: HTMLElement): number | null {
      const index = events.indexOf(target);
      if (!section || index < 0) return null;
      steps.aim(index);
      return box.top + eventRest(index, events.length, step);
    },
    /** Colour of the wall, or `null` when it is not on screen or the events are plain text. */
    update({ scroll, dt, height }: Frame): SectionTone | null {
      if (!section || scroll > box.top + box.height) return null;
      show(steps.pick(scroll - box.top, dt, step, height));
      settle();
      almanac?.update(dt);
      return wall;
    },
    dispose: () => almanac?.dispose(),
  };
}
