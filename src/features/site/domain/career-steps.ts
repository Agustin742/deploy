import { clamp } from "./motion";

/**
 * How the skin of /empleo opens as the page goes up: one spot grows until its blue is the whole screen, and the page
 * goes on over that blue. Everything here is pure: the shader paints the opening and its text is cut with the same
 * outline.
 *
 * Positions are in shader units: the short side of the screen goes from -0.5 to 0.5, y grows upwards.
 */

export interface Opening {
  x: number;
  y: number;
  /** Radius. */
  size: number;
  /** How dark the edge of the opening is: below zero the edge is not drawn at all. */
  rim: number;
}

/** Centre across, centre along, half width and half height of the body of skin. */
export type Body = readonly [number, number, number, number];

export interface ScreenShape {
  /** Half the screen, measured in shader units. */
  halfWidth: number;
  halfHeight: number;
  /** Phones: the body lies on its side and the openings stack up. */
  narrow: boolean;
}

/** An opening so far away that it paints nothing. */
export const NO_OPENING: Opening = { x: 9, y: 9, size: 0, rim: -0.03 };

/* ---- Edge of an opening, shared by the shader and the CSS clip of the text ---- */

/** The edge is a circle that breathes with two and three lobes. */
export const RIM_SHAPE = {
  twoLobes: { amplitude: 0.085, phase: 0.9 },
  threeLobes: { amplitude: 0.05, phase: 2.2 },
  /** Radians per second the lobes drift. */
  driftSpeed: 0.3,
  /** The three lobes drift slower than the two. */
  threeLobesDrift: 0.7,
};

/** How much longer or shorter than its radius an opening is in one direction. */
export function rimStretch(angle: number, drift: number): number {
  const { twoLobes, threeLobes, threeLobesDrift } = RIM_SHAPE;
  return (
    1 +
    twoLobes.amplitude * Math.sin(2 * angle + twoLobes.phase + drift) +
    threeLobes.amplitude * Math.sin(3 * angle + threeLobes.phase - drift * threeLobesDrift)
  );
}

const OUTLINE_POINTS = 48;

/** CSS `clip-path` with the outline of an opening. Pixels from the top left corner of the screen. */
export function rimOutline(radius: number, centreX: number, centreY: number, seconds: number): string {
  const drift = seconds * RIM_SHAPE.driftSpeed;
  const points = Array.from({ length: OUTLINE_POINTS }, (_, i) => {
    const angle = (i / OUTLINE_POINTS) * 2 * Math.PI;
    const reach = radius * rimStretch(angle, drift);
    return `${(centreX + reach * Math.cos(angle)).toFixed(1)}px ${(centreY - reach * Math.sin(angle)).toFixed(1)}px`;
  });
  return `polygon(${points.join()})`;
}

/* ---- The opening, in screens scrolled ---- */

/** Here the spot is as big as it will grow, and covers the screen. */
const GROWTH_ENDS = 0.9;
/** Before this the text is still inside the spot that is about to open. */
const TEXT_APPEARS = 0.03;

/** Where the first spot sits before it grows. */
function firstSpotCentre({ halfWidth, halfHeight, narrow }: ScreenShape, onFooter: boolean): [number, number] {
  if (narrow) return [0.14, -halfHeight + (onFooter ? 0.51 : 0.3)];
  return [halfWidth * (onFooter ? 0.72 : 0.63), 0.06];
}

function bodyOf(screen: ScreenShape, onFooter: boolean): Body {
  const { halfWidth, halfHeight, narrow } = screen;
  if (onFooter) return narrow ? [0.06, -halfHeight + 0.5, 0.6, 0.2] : [halfWidth * 1.02, -0.12, halfWidth * 0.62, 0.74];
  return narrow ? [0.08, -halfHeight - 0.1, 0.66, 0.66] : [halfWidth * 0.98, -0.02, halfWidth * 0.74, 0.86];
}

export interface SkinView {
  body: Body;
  opening: Opening;
}

/** What the shader paints at the foot of the page: a closed skin with nothing open. */
export function footerView(screen: ScreenShape): SkinView {
  const [x, y] = firstSpotCentre(screen, true);
  return { body: bodyOf(screen, true), opening: { x, y, size: 0, rim: -0.03 } };
}

export interface SpotView extends SkinView {
  /** The text behind the spot. */
  text: { shown: boolean; cut: boolean };
}

/** The spot and its text at a scroll position, in screens. */
export function spotAt(screens: number, screen: ScreenShape): SpotView {
  const growth = clamp(screens / GROWTH_ENDS);
  const [x, y] = firstSpotCentre(screen, false);
  const size = 2.3 * growth ** 3 + 0.75 * growth;
  return {
    body: bodyOf(screen, false),
    opening: { x, y, size, rim: Math.max(0.028, 0.085 - size) },
    text: { shown: screens > TEXT_APPEARS, cut: growth < 1 },
  };
}

/* ---- The tool: one screen at a time, like sheets on a table ---- */

/** Screens of the tool lit while the page goes up: the last one whose top is close enough, or `null` before the first. */
export function toolScreenAt(scroll: number, tops: readonly number[], height: number): number | null {
  let lit: number | null = null;
  for (let index = 0; index < tops.length; index++) {
    // The first screen shows up a little earlier, so the sheets are there when the section arrives.
    const reach = index === 0 ? 0.75 : 0.5;
    if (scroll > tops[index] - height * reach) lit = index;
  }
  return lit;
}
