/**
 * A place in the page that a strong gesture cannot jump over: the page waits there until its movement has been seen.
 * Only what the hand is scrolling stops. A link, or the key that goes to the end, passes.
 */

/** A finger that let go keeps the page moving for this long. */
const GESTURE_MS = 3000;
/** The wheel is quiet for this long when a gesture ends. */
const QUIET_MS = 140;
/** Time to notice the text once it is there. */
const SEEN_MS = 350;
/** Nobody is kept longer than this. */
const LONGEST_MS = 2400;
/** The movement arrived when it is this close, in pixels. */
const ARRIVED_PX = 24;
/** Going back above this part of the way, the next pass stops again. */
const REARM_AT = 0.35;

export interface StopReading {
  now: number;
  scroll: number;
  /** The scroll the movement of the page has reached. */
  trail: number;
  /** Where the page stops. */
  at: number;
}

export class ReadingStop {
  private armed: boolean | null = null;
  private heldSince: number | null = null;
  private arrivedAt: number | null = null;
  private pushedAt = -Infinity;

  get holding(): boolean {
    return this.heldSince !== null;
  }

  /** The hand scrolls: down pushes against the stop, up leaves it. */
  push(now: number, down: boolean): void {
    if (down) this.pushedAt = now;
    else this.release();
  }

  /** Something that is not a gesture moves the page. */
  release(): void {
    this.pushedAt = -Infinity;
    this.heldSince = null;
  }

  /** Where the page has to be now, or `null` to leave it alone. */
  update({ now, scroll, trail, at }: StopReading): number | null {
    // A page that opens further down has nothing to stop.
    this.armed ??= scroll < at;
    if (scroll < at * REARM_AT && !this.holding) this.armed = true;
    if (this.armed && scroll >= at) {
      this.armed = false;
      if (now - this.pushedAt < GESTURE_MS) {
        this.heldSince = now;
        this.arrivedAt = null;
      }
    }
    if (this.heldSince === null) return null;

    if (this.arrivedAt === null && Math.abs(at - trail) < ARRIVED_PX) this.arrivedAt = now;
    const seen = this.arrivedAt !== null && now - this.arrivedAt >= SEEN_MS && now - this.pushedAt >= QUIET_MS;
    if (seen || now - this.heldSince >= LONGEST_MS) {
      this.release();
      return null;
    }
    return at;
  }
}
