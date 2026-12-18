/**
 * Which event is on, read from the scroll while the screen is pinned.
 *
 * One gesture changes one event, short or long. When it ends, the page goes to the resting place of that event, so the
 * next gesture always starts from the same point. Nobody sees that move, because the screen is pinned.
 */

const TURN_PAUSE_SECONDS = 0.25;
/** Less than this is a hand resting on the wheel. One press of an arrow key is 40. */
const GESTURE_PX = 30;
/** A gesture this many steps long goes on to the following event. */
const LONG_GESTURE_STEPS = 1.1;
/** A click on a date takes the page there in less than this. */
const TRAVEL_SECONDS = 1.6;

/** Scroll where an event rests: the first at the very top, the last right before the page goes on. */
export function eventRest(index: number, count: number, step: number): number {
  if (count > 1 && index === count - 1) return step * count - 2;
  return step * index;
}

export class EventSteps {
  current = 0;
  private lastScroll: number | null = null;
  private turnStart = 0;
  private changedInTurn = false;
  private direction = 0;
  private pause = 0;
  private travelling = 0;

  constructor(readonly count: number) {}

  /** The person asked for this event: what passes on the way there is not shown. */
  aim(index: number): void {
    this.current = index;
    this.travelling = TRAVEL_SECONDS;
  }

  /** `scroll` is measured from the top of the pinned section. */
  pick(scroll: number, seconds: number, step: number, screenHeight: number): number {
    const last = this.lastScroll;
    this.lastScroll = scroll;
    if (this.travelling > 0) {
      const arrived = Math.abs(scroll - eventRest(this.current, this.count, step)) <= 2;
      this.travelling = arrived ? 0 : this.travelling - seconds;
      this.startTurn(scroll, true);
      return this.current;
    }
    const moved = last === null ? Infinity : scroll - last;
    if (moved === 0) {
      this.pause += seconds;
      return this.current;
    }
    if (Math.abs(moved) > screenHeight * 0.9) return this.jumpTo(scroll, step);

    const direction = Math.sign(moved);
    if (this.pause > TURN_PAUSE_SECONDS || direction !== this.direction) this.startTurn(scroll - moved, false);
    this.direction = direction;
    this.pause = 0;
    // Coming back up from the rest of the page, the last event is seen before a gesture can change it.
    if (scroll > step * this.count) this.startTurn(scroll, true);

    const needed = this.changedInTurn ? step * LONG_GESTURE_STEPS : GESTURE_PX;
    if (Math.abs(scroll - this.turnStart) >= needed) {
      this.current = this.within(this.current + direction);
      this.startTurn(scroll, true);
    }
    return this.current;
  }

  /** Where the page should go now that the gesture ended, or `null` to leave it where it is. */
  restingPlace(step: number): number | null {
    const scroll = this.lastScroll;
    if (scroll === null || this.travelling > 0 || this.pause <= TURN_PAUSE_SECONDS) return null;
    if (this.count < 2 || scroll < 0 || scroll > step * this.count) return null;
    const rest = eventRest(this.current, this.count, step);
    return Math.abs(scroll - rest) <= 2 ? null : rest;
  }

  /** The page was moved to the resting place: that was not a gesture. */
  settleAt(scroll: number): void {
    this.lastScroll = scroll;
    this.startTurn(scroll, false);
  }

  private jumpTo(scroll: number, step: number): number {
    this.current = this.within(Math.round(scroll / step));
    this.startTurn(scroll, true);
    this.pause = 0;
    return this.current;
  }

  private startTurn(scroll: number, changed: boolean): void {
    this.turnStart = scroll;
    this.changedInTurn = changed;
  }

  private within(index: number): number {
    return Math.min(this.count - 1, Math.max(0, index));
  }
}
