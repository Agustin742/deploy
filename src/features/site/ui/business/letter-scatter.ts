/** Where each letter of a title waits before it joins the rest. It is always the same, so scrolling back undoes it. */

export interface LetterOffset {
  /** Distances in font sizes, so the scatter scales with the title. */
  x: number;
  y: number;
  /** Degrees. */
  turn: number;
}

const SPREAD_ACROSS = 0.16;
const SPREAD_UP_DOWN = 0.62;
const MAX_TURN = 16;

export function scatterOf(letterCount: number): LetterOffset[] {
  return Array.from({ length: letterCount }, (_, i) => ({
    x: (i - (letterCount - 1) / 2) * SPREAD_ACROSS,
    y: Math.sin(i * 2.4 + letterCount) * SPREAD_UP_DOWN,
    turn: Math.sin(i * 4.1 + 1) * MAX_TURN,
  }));
}

/** `apartness` goes from 1 (as far as it waits) to 0 (in its place, where it has no transform at all). */
export function scatterTransform({ x, y, turn }: LetterOffset, apartness: number, fontSize: number): string {
  if (!apartness) return "";
  const across = (x * apartness * fontSize).toFixed(1);
  const upDown = (y * apartness * fontSize).toFixed(1);
  return `translate(${across}px,${upDown}px) rotate(${(turn * apartness).toFixed(2)}deg)`;
}
