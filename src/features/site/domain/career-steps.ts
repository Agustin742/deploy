import { clamp, mix, smooth } from "./motion";

/**
 * How the skin of /empleo opens as the page goes up. First a spot grows until it is the whole screen, then the blue
 * closes around each of the three steps in turn. Everything here is pure: the shader paints these openings and the
 * text of each step is cut with the same outline.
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

/* ---- Timing, in screens scrolled ---- */

interface Stretch {
  from: number;
  to: number;
}

/** The spot is as big as it will grow before the text of the first step. */
const GROWTH_ENDS = 0.9;
/** From here on the page is inside the blue and the steps begin. */
export const STEPS_BEGIN = 1;
const FIRST_STEP_OPENS: Stretch = { from: 1, to: 1.45 };
const SECOND_STEP_OPENS: Stretch = { from: 1.7, to: 2.15 };
const THIRD_STEP_OPENS: Stretch = { from: 2.4, to: 2.85 };
const THIRD_STEP_CLOSES: Stretch = { from: 3.1, to: 3.45 };
const SKIN_FADES: Stretch = { from: 3.15, to: 3.6 };
/** Before this the first text is still inside the spot that is about to open. */
const FIRST_TEXT_APPEARS = 0.03;
const FIRST_TEXT_GONE = 0.98;
/** An opening smaller than this is too small to hold any text. */
const SMALLEST_READABLE = 0.04;

const through = (screens: number, { from, to }: Stretch): number => smooth(clamp((screens - from) / (to - from)));

/* ---- Shapes ---- */

const WIDE_STEP_SIZE = 0.43;
const NARROW_STEP_SIZE = 0.425;
const FULL_SCREEN_SIZE = 3.05;
/** How wide the text of a step is, compared with the opening that holds it. */
const TEXT_WIDTH_PER_SIZE = 1.36;

const stepSize = (narrow: boolean): number => (narrow ? NARROW_STEP_SIZE : WIDE_STEP_SIZE);

/** Dark edge of an opening: thicker while it is small. */
const rimOfSize = (size: number): number => -0.03 + 0.06 * clamp(size / 0.08);

const spot = (x: number, y: number, size: number): Opening => ({ x, y, size, rim: rimOfSize(size) });

/** Width in pixels of the text of a step. */
export const stepTextWidth = (unit: number, narrow: boolean): number => stepSize(narrow) * unit * TEXT_WIDTH_PER_SIZE;

/** Where each step opens, in order. */
function stepCentres({ halfWidth, narrow }: ScreenShape): [number, number][] {
  return narrow
    ? [
        [0, 0.16],
        [0, -0.2],
        [0, 0.04],
      ]
    : [
        [-halfWidth * 0.47, 0.01],
        [halfWidth * 0.45, -0.02],
        [-halfWidth * 0.1, 0.02],
      ];
}

/** Where the first spot sits before it grows. */
function firstSpotCentre({ halfWidth, halfHeight, narrow }: ScreenShape, onFooter: boolean): [number, number] {
  if (narrow) return [0.14, -halfHeight + (onFooter ? 0.51 : 0.3)];
  return [halfWidth * (onFooter ? 0.72 : 0.63), 0.06];
}

function bodyOf(screen: ScreenShape, screens: number, onFooter: boolean): Body {
  const { halfWidth, halfHeight, narrow } = screen;
  if (onFooter) return narrow ? [0.06, -halfHeight + 0.5, 0.6, 0.2] : [halfWidth * 1.02, -0.12, halfWidth * 0.62, 0.74];
  if (screens >= STEPS_BEGIN) return [0, narrow ? 0 : -0.1, halfWidth * 1.7, halfHeight * 2.5];
  return narrow ? [0.08, -halfHeight - 0.1, 0.66, 0.66] : [halfWidth * 0.98, -0.02, halfWidth * 0.74, 0.86];
}

/** Where the skin is looked at: it drifts a little while the steps go by. */
export const skinPanAt = (screens: number): [number, number] => [2.1 + clamp(screens - 1, 0, 2.5) * 0.12, 7.4];

/** What the shader paints at the foot of the page: a closed skin with nothing open. */
export function footerView(screen: ScreenShape): { body: Body; openings: [Opening, Opening] } {
  const [x, y] = firstSpotCentre(screen, true);
  return { body: bodyOf(screen, 0, true), openings: [{ x, y, size: 0, rim: -0.03 }, NO_OPENING] };
}

export interface StepView {
  opening: Opening;
  /** Its text is on screen. */
  shown: boolean;
  opacity: number;
  scale: number;
}

export interface StepsView {
  body: Body;
  /** The two openings the shader paints. */
  openings: [Opening, Opening];
  steps: StepView[];
  /** 1 while the skin is on screen, down to 0 when the last opening closes. */
  light: number;
  /** The text inside the first spot, before the steps. */
  firstText: { shown: boolean; opacity: number; cut: boolean };
}

/** The openings and texts of the hero at a scroll position, in screens. */
export function stepsAt(screens: number, screen: ScreenShape): StepsView {
  const settled = stepSize(screen.narrow);
  const growth = clamp(screens / GROWTH_ENDS);
  const first = through(screens, FIRST_STEP_OPENS);
  const second = through(screens, SECOND_STEP_OPENS);
  const third = through(screens, THIRD_STEP_OPENS);
  const leaving = through(screens, THIRD_STEP_CLOSES);

  const [startX, startY] = firstSpotCentre(screen, false);
  const [firstHome, secondHome, thirdHome] = stepCentres(screen);
  const growing = 2.3 * growth ** 3 + 0.75 * growth;
  const firstSize =
    screens < STEPS_BEGIN ? growing : Math.exp(mix(Math.log(FULL_SCREEN_SIZE), Math.log(settled), first)) * (1 - second);

  const firstOpening: Opening =
    screens < STEPS_BEGIN
      ? { x: startX, y: startY, size: firstSize, rim: Math.max(0.028, 0.085 - firstSize) }
      : spot(mix(startX, firstHome[0], first), mix(startY, firstHome[1], first), firstSize);
  const secondOpening = spot(secondHome[0], secondHome[1], settled * second * (1 - third));
  const thirdOpening = spot(thirdHome[0], thirdHome[1], settled * third * (1 - leaving));

  const openings: [Opening, Opening] =
    screens < STEPS_BEGIN
      ? [firstOpening, NO_OPENING]
      : screens < SECOND_STEP_OPENS.to
        ? [firstOpening, secondOpening]
        : [secondOpening, thirdOpening];

  const steps = [firstOpening, secondOpening, thirdOpening].map((opening, index): StepView => {
    const textFades = index > 0 || first === 1 ? clamp((opening.size / settled - 0.58) * 3.2) : clamp(first * 2.4 - 1.2);
    return {
      opening,
      shown: screens > STEPS_BEGIN && opening.size > SMALLEST_READABLE,
      opacity: textFades,
      scale: Math.min(1, 0.72 + (0.28 * opening.size) / settled),
    };
  });

  return {
    body: bodyOf(screen, screens, false),
    openings,
    steps,
    light: 1 - through(screens, SKIN_FADES),
    firstText: {
      shown: screens > FIRST_TEXT_APPEARS && first < FIRST_TEXT_GONE,
      opacity: 1 - clamp(first * 1.8),
      cut: growth < 1 || screens > STEPS_BEGIN,
    },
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
