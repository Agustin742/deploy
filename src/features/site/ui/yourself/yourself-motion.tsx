"use client";

import { clamp, mix, smooth } from "../../domain/motion";
import {
  edgeLine,
  isPaperAtCentre,
  PARKED_EDGE,
  rollAt,
  rollEdgeX,
  sayingPhase,
  uncoversNight,
  type Roll,
  type ScreenPoint,
} from "../../domain/skin-roll";
import { YOURSELF_SKIN } from "../../infrastructure/skin/yourself-skin";
import {
  setFlag,
  type Box,
  type Frame,
  type PageDefinition,
  type PageScene,
  type SceneTools,
} from "../motion/page-motion";
import { SkinMotion } from "../motion/skin-motion";

const NOWHERE: Box = { top: 0, height: 1 };

/** The opening is over after this many screens of scroll: the first roll is already crossing at half a screen. */
const INTRO_GONE_AT = 0.53;
const SKIN_PAN = [5.6, 4.2];
const SKIN_SPOT_SIZE = 0.85;
/** How wide a roll is, in shader units. */
const ROLL_WIDTH = { wide: 0.36, narrow: 0.26 };

/** Centre and half size of the body: across, along, half width, half height. */
function bodyShape({ narrow, halfWidth, halfHeight }: Frame, onFooter: boolean): number[] {
  if (narrow) return onFooter ? [0.06, -halfHeight + 0.46, 0.62, 0.34] : [0.08, -halfHeight - 0.06, 0.68, 0.64];
  return [halfWidth * 0.94, -0.02, halfWidth * 0.74, onFooter ? 0.8 : 0.9];
}

/** Far to the left of the body: nothing is left of the old skin. */
const ALL_SHED = -9;

/** How far the old skin has come off: it goes as the opening scrolls. */
function shedAmount({ narrow, halfWidth }: Frame, screens: number): number {
  const atRest = narrow ? -0.25 : halfWidth * 0.58;
  return mix(atRest, narrow ? -0.9 : -0.05, smooth(clamp(screens / 0.6)));
}

const toPolygonPoints = (points: ScreenPoint[]) => points.map(({ x, y }) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(", ");

/** The part of a thought the roll has uncovered: to the right of its edge. */
const uncoveredBy = (edge: ScreenPoint[]) => `polygon(${toPolygonPoints(edge)}, 100% 100%, 100% 0)`;
/** The part of a thought the next roll has not reached yet: to the left of the back of that roll. */
const notYetCoveredBy = (backOfRoll: ScreenPoint[]) => `polygon(${toPolygonPoints(backOfRoll)}, 0 100%, 0 0)`;

function createYourselfScene(tools: SceneTools): PageScene {
  const { part, parts, boxOf, still } = tools;
  const hero = part("hero");
  const intro = part("intro");
  const sayings = parts("saying");

  let heroBox = NOWHERE;
  let introBox = NOWHERE;
  // Until the movement starts, the four thoughts are a plain block below the intro.
  setFlag(hero, "data-armed", !still);

  const uncoverSayings = (frame: Frame, roll: Roll, edgeX: number, rollWidth: number) => {
    const space = { unit: frame.unit, halfWidth: frame.halfWidth, halfHeight: frame.halfHeight, seconds: frame.seconds };
    sayings.forEach((saying, i) => {
      const phase = sayingPhase(i, roll);
      saying.style.visibility = phase === "hidden" ? "hidden" : "visible";
      if (phase === "arriving") saying.style.clipPath = roll.progress < 1 ? uncoveredBy(edgeLine(edgeX, 0, space)) : "";
      if (phase === "leaving") saying.style.clipPath = notYetCoveredBy(edgeLine(edgeX, -rollWidth, space));
    });
  };

  return {
    measure() {
      heroBox = boxOf(hero);
      introBox = boxOf(intro);
    },
    frame(frame) {
      const { scroll, trail, height, narrow, halfWidth, footer } = frame;
      const screens = still ? 0 : trail / height;
      const roll = rollAt(screens);
      const rollWidth = narrow ? ROLL_WIDTH.narrow : ROLL_WIDTH.wide;
      const edgeX = roll.index < 0 ? PARKED_EDGE : rollEdgeX(halfWidth, rollWidth, roll.progress);

      intro.style.opacity = String(1 - clamp(screens * 2.6 - 0.35));
      intro.style.visibility = screens > INTRO_GONE_AT ? "hidden" : "";
      if (!still && scroll < heroBox.height + height) uncoverSayings(frame, roll, edgeX, rollWidth);

      const overPaper = !still && scroll < heroBox.height && isPaperAtCentre(roll);
      // The shade of the menu is for the skin: once a roll has left only paper, the menu is paper too.
      const rollUnderMenu = roll.progress > 0.1 && roll.progress < 0.9;
      const shared = { uPan: SKIN_PAN, uZoom: narrow ? 1.3 : 1.05, uSpotSize: SKIN_SPOT_SIZE };
      return {
        ...(overPaper && { track: "paper" as const }),
        ...(overPaper && !rollUnderMenu && { header: "paper" as const }),
        skin: [
          {
            // Without movement the thoughts sit below the intro as plain text, so the skin only covers the intro.
            box: still ? introBox : heroBox,
            pinned: !still,
            uniforms: {
              ...shared,
              uBody: bodyShape(frame, false),
              uRoll: [edgeX, rollWidth, roll.index < 0 ? 0 : Number(uncoversNight(roll.index))],
              uShed: shedAmount(frame, screens),
              uBodyOn: roll.index <= 0 ? 1 : 0,
              uLight: roll.index <= 0 ? 1 : 0,
            },
          },
          {
            box: footer,
            uniforms: { ...shared, uBody: bodyShape(frame, true), uRoll: [PARKED_EDGE, rollWidth, 0], uShed: ALL_SHED, uBodyOn: 1 },
          },
        ],
      };
    },
  };
}

const YOURSELF: PageDefinition = { fragment: YOURSELF_SKIN, createScene: createYourselfScene };

export function YourselfMotion() {
  return <SkinMotion definition={YOURSELF} />;
}
