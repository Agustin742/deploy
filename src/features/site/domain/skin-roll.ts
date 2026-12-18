import { clamp, mix, smooth } from "./motion";

/**
 * The "rolls" of skin that cross the screen while the opening scrolls: each one uncovers the next thought.
 * Pure math only. The shader draws the same wavy edge from `EDGE_WAVES`, so the text and the skin stay together.
 */

/** From where to where a roll crosses, in screens of scroll. */
export interface RollWindow {
  start: number;
  end: number;
}

export const ROLL_WINDOWS: readonly RollWindow[] = [
  { start: 0.45, end: 0.95 },
  { start: 1.25, end: 1.7 },
  { start: 2, end: 2.45 },
  { start: 2.75, end: 3.2 },
];

/** The roll that is crossing, or the last one that did. `index` is -1 before the first one starts. */
export interface Roll {
  index: number;
  /** 0 when it enters on the right, 1 when it has left on the left. */
  progress: number;
}

export function rollAt(screens: number): Roll {
  const index = ROLL_WINDOWS.findLastIndex(({ start }) => screens > start);
  if (index < 0) return { index, progress: 0 };
  const { start, end } = ROLL_WINDOWS[index];
  return { index, progress: smooth(clamp((screens - start) / (end - start))) };
}

/** Which skin each roll uncovers: coral on the even ones, night on the odd ones. */
export const uncoversNight = (rollIndex: number): boolean => rollIndex % 2 === 1;

/** True when the middle of the screen is coral: the scrollbar takes the same colour. */
export function isCoralAtCentre({ index, progress }: Roll): boolean {
  if (index < 0) return false;
  return progress > 0.5 ? !uncoversNight(index) : uncoversNight(index);
}

/** The roll starts and ends this far outside the screen. */
const ROLL_MARGIN = 0.08;
/** Where the edge is parked when no roll is on screen: far to the right. */
export const PARKED_EDGE = 9;

/** Where the edge of the roll is, in shader units. `rollWidth` is how wide the roll is. */
export function rollEdgeX(halfWidth: number, rollWidth: number, progress: number): number {
  return mix(halfWidth + ROLL_MARGIN + rollWidth, -halfWidth - ROLL_MARGIN, progress);
}

export interface EdgeWave {
  amplitude: number;
  frequency: number;
  /** How fast the wave drifts along the edge. */
  drift: number;
  phase: number;
}

/** The edge is not straight: two slow waves added together. */
export const EDGE_WAVES: readonly EdgeWave[] = [
  { amplitude: 0.045, frequency: 4, drift: 0.3, phase: 1 },
  { amplitude: 0.022, frequency: 9, drift: -0.2, phase: 0 },
];

/** How far the edge is pushed sideways at a height of the screen (`y`, in shader units). */
export function edgeWave(y: number, seconds: number): number {
  return EDGE_WAVES.reduce(
    (total, { amplitude, frequency, drift, phase }) => total + amplitude * Math.sin(frequency * y + seconds * drift + phase),
    0,
  );
}

/** What each thought is doing: being uncovered by the roll that crosses, or being covered by the next one. */
export type SayingPhase = "arriving" | "leaving" | "hidden";

export function sayingPhase(sayingIndex: number, { index, progress }: Roll): SayingPhase {
  if (sayingIndex === index && progress > 0) return "arriving";
  if (sayingIndex === index - 1 && progress < 1) return "leaving";
  return "hidden";
}

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface EdgeSpace {
  /** Pixels of one shader unit. */
  unit: number;
  /** Half the screen, in shader units. */
  halfWidth: number;
  halfHeight: number;
  seconds: number;
}

const EDGE_SEGMENTS = 16;

/** The wavy edge as points in pixels, from the top of the screen to the bottom. `shift` moves it sideways. */
export function edgeLine(edgeX: number, shift: number, { unit, halfWidth, halfHeight, seconds }: EdgeSpace): ScreenPoint[] {
  return Array.from({ length: EDGE_SEGMENTS + 1 }, (_, i) => {
    const y = halfHeight - (i / EDGE_SEGMENTS) * 2 * halfHeight;
    return {
      x: (halfWidth + edgeX + shift + edgeWave(y, seconds)) * unit,
      y: (halfHeight - y) * unit,
    };
  });
}
