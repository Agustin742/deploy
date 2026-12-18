/** Pure math behind the site's movement. Nothing here knows about the browser. */

export const clamp = (value: number, min = 0, max = 1): number => Math.min(max, Math.max(min, value));

/** Eases a 0..1 progress at both ends. */
export const smooth = (progress: number): number => progress * progress * (3 - 2 * progress);

export const mix = (from: number, to: number, progress: number): number => from + (to - from) * progress;

/** Progress, from 0 to 1, of a scroll position along a stretch of the page. */
export const progressAlong = (position: number, start: number, length: number): number =>
  clamp((position - start) / Math.max(1, length));

export interface SpringFeel {
  stiffness: number;
  damping: number;
  mass: number;
}

/** Trails behind and settles without bouncing. */
export const HEAVY: SpringFeel = { stiffness: 70, damping: 22, mass: 0.7 };

const MAX_STEP_SECONDS = 0.004;

/** A value that chases its target the way a weight on a spring would. */
export class Spring {
  value: number;
  target: number;
  velocity = 0;

  constructor(
    value: number,
    private readonly feel: SpringFeel = HEAVY,
  ) {
    this.value = value;
    this.target = value;
  }

  /** Moves forward in small steps, so a late frame never makes the spring blow up. */
  advance(seconds: number): number {
    const { stiffness, damping, mass } = this.feel;
    const steps = Math.ceil(seconds / MAX_STEP_SECONDS);
    const step = seconds / steps;
    for (let i = 0; i < steps; i++) {
      const force = stiffness * (this.target - this.value) - damping * this.velocity;
      this.velocity += (force / mass) * step;
      this.value += this.velocity * step;
    }
    return this.value;
  }

  jumpTo(value: number): void {
    this.value = value;
    this.target = value;
    this.velocity = 0;
  }
}
