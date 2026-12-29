"use client";

import { clamp, mix, progressAlong, smooth } from "../../domain/motion";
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
import { createReading } from "../motion/reading";
import { SkinMotion } from "../motion/skin-motion";

const NOWHERE: Box = { top: 0, height: 1 };

/** The opening is over after this many screens of scroll: the first roll is already crossing at half a screen. */
const INTRO_GONE_AT = 0.53;
const SKIN_PAN = [5.6, 4.2];
const SKIN_SPOT_SIZE = 0.85;
/** How wide a roll is, in shader units. */
const ROLL_WIDTH = { wide: 0.36, narrow: 0.26 };

/** Centre and half size of the body: across, along, half width, half height. */
function bodyShape({ narrow, onFooter, halfWidth, halfHeight }: Frame): number[] {
  if (narrow) return onFooter ? [0.06, -halfHeight + 0.46, 0.62, 0.34] : [0.08, -halfHeight - 0.06, 0.68, 0.64];
  return [halfWidth * 0.94, -0.02, halfWidth * 0.74, onFooter ? 0.8 : 0.9];
}

/** How far the old skin has come off: it goes as the opening scrolls, and is gone on the footer. */
function shedAmount({ narrow, onFooter, halfWidth }: Frame, screens: number): number {
  if (onFooter) return -9;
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
  const sessions = parts("session");
  const reading = createReading(tools);

  let heroBox = NOWHERE;
  let introBox = NOWHERE;
  let sessionBoxes: Box[] = [];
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

  const moveContent = (frame: Frame, screens: number) => {
    const { trail, height } = frame;
    intro.style.opacity = String(1 - clamp(screens * 2.6 - 0.35));
    intro.style.visibility = screens > INTRO_GONE_AT ? "hidden" : "";
    sessions.forEach((session, i) => {
      const painted = still ? 1 : smooth(progressAlong(trail + height * 0.86, sessionBoxes[i].top, height * 0.4));
      session.style.setProperty("--painted", String(painted));
    });
    reading.update(frame);
  };

  return {
    measure() {
      heroBox = boxOf(hero);
      introBox = boxOf(intro);
      sessionBoxes = sessions.map(boxOf);
      reading.measure();
    },
    frame(frame) {
      const { scroll, trail, height, narrow, onFooter, halfWidth } = frame;
      const screens = still ? 0 : trail / height;
      const roll = rollAt(screens);
      const rollWidth = narrow ? ROLL_WIDTH.narrow : ROLL_WIDTH.wide;
      const parked = onFooter || roll.index < 0;
      const edgeX = parked ? PARKED_EDGE : rollEdgeX(halfWidth, rollWidth, roll.progress);

      moveContent(frame, screens);
      // Without movement the thoughts sit below the intro as plain text, so the skin only covers the intro.
      const inOpening = scroll < (still ? introBox.height : heroBox.height);
      if (!still && !onFooter && scroll < heroBox.height + height) uncoverSayings(frame, roll, edgeX, rollWidth);

      const bodyShown = onFooter || roll.index <= 0;
      const skinVisible = inOpening || onFooter;
      const overPaper = !still && !onFooter && inOpening && isPaperAtCentre(roll);
      // The shade of the menu is for the skin: once a roll has left only paper, the menu is paper too.
      const rollUnderMenu = roll.progress > 0.1 && roll.progress < 0.9;
      return {
        headerTone: !skinVisible ? "night" : overPaper && !rollUnderMenu ? "paper" : null,
        trackTone: overPaper ? "paper" : "night",
        skin: skinVisible
          ? {
              uniforms: {
                uPan: SKIN_PAN,
                uZoom: narrow ? 1.3 : 1.05,
                uSpotSize: SKIN_SPOT_SIZE,
                uBody: bodyShape(frame),
                uRoll: [edgeX, rollWidth, parked ? 0 : Number(uncoversNight(roll.index))],
                uShed: shedAmount(frame, screens),
                uBodyOn: bodyShown ? 1 : 0,
                // On the footer the shared engine lights the body up little by little.
                ...(onFooter ? {} : { uLight: bodyShown ? 1 : 0 }),
              },
            }
          : null,
      };
    },
  };
}

const YOURSELF: PageDefinition = { fragment: YOURSELF_SKIN, createScene: createYourselfScene };

export function YourselfMotion() {
  return <SkinMotion definition={YOURSELF} />;
}
