"use client";

import { footerView, NO_OPENING, rimOutline, spotAt, toolScreenAt, type Opening, type ScreenShape, type SkinView, type SpotView } from "../../domain/career-steps";
import { clamp } from "../../domain/motion";
import { CAREER_SKIN } from "../../infrastructure/skin/career-skin";
import {
  NARROW_WIDTH,
  setFlag,
  type Box,
  type Frame,
  type PageDefinition,
  type PageScene,
  type SceneTools,
} from "../motion/page-motion";
import { SkinMotion } from "../motion/skin-motion";

const NOWHERE: Box = { top: 0, height: 1 };
/** A pointer that moves less than this did not really move: scrolling makes the browser report it anyway. */
const REAL_MOVE_PX = 3;

/** The intro is gone after this many screens. */
const INTRO_GONE = 0.36;
/** From this screen on the whole window is blue, so the menu and the scrollbar are too. */
const BLUE_WINDOW_FROM = 0.75;

const toUniform = ({ x, y, size, rim }: Opening): number[] => [x, y, size, rim];

const skinUniforms = ({ body, opening }: SkinView, narrow: boolean) => ({
  uPan: [2.1, 7.4],
  uZoom: narrow ? 1.3 : 1.05,
  uSpotSize: 0.95,
  uBody: [...body],
  uOpeningA: toUniform(opening),
  uOpeningB: toUniform(NO_OPENING),
});

function createCareerScene({ part, parts, boxOf, still, touch, signal }: SceneTools): PageScene {
  const hero = part("hero");
  const first = part("first");
  const intro = part("intro");
  const behindSpot = part("behind-spot");
  const desk = part("desk");
  const toolScreens = parts("tool-screen");
  const sheets = parts("sheet");
  const extras = parts("extra");
  let toolTops: number[] = [];
  let heroBox = NOWHERE;
  let firstBox = NOWHERE;
  // Nothing is hidden until here: without script the page is complete.
  setFlag(hero, "data-armed", !still);
  setFlag(desk, "data-armed", true);

  /** The word of the service under the mouse is painted with the skin. Where there is no mouse, all of them are. */
  const pointsWithMouse = () => !touch && window.innerWidth > NARROW_WIDTH;
  const paintWord = (pointed: HTMLElement | undefined) =>
    extras.forEach((extra) => setFlag(extra, "data-on", !pointsWithMouse() || extra === pointed));

  let lastX = -1;
  let lastY = -1;
  window.addEventListener(
    "pointermove",
    (event) => {
      if (Math.hypot(event.clientX - lastX, event.clientY - lastY) < REAL_MOVE_PX) return;
      lastX = event.clientX;
      lastY = event.clientY;
      const under = (event.target as Element).closest?.<HTMLElement>('[data-part="extra"]');
      if (under) paintWord(under);
    },
    { passive: true, signal },
  );
  extras.forEach((extra) => extra.addEventListener("focusin", () => paintWord(extra), { signal }));

  /** The text is cut with the outline the shader draws, exactly where the opening ends. */
  const uncoverText = ({ text, opening }: SpotView, { unit, height, seconds }: Frame) => {
    const { x, y, size } = opening;
    // Once it is all blue the page paints it too: in a fast scroll the canvas arrives late and would leave a dark line.
    setFlag(behindSpot, "data-filled", text.shown && !text.cut);
    behindSpot.style.visibility = text.shown ? "visible" : "hidden";
    behindSpot.style.clipPath = text.cut
      ? rimOutline(size * unit, window.innerWidth / 2 + x * unit, height / 2 - y * unit, seconds)
      : "";
  };

  /** The text of the screen being read is lit, and the sheets up to it are on the pile. */
  const pileSheets = ({ scroll, height }: Frame) => {
    const lit = toolScreenAt(scroll, toolTops, height);
    toolScreens.forEach((screen, i) => setFlag(screen, "data-lit", i === (lit ?? 0)));
    sheets.forEach((sheet, i) => setFlag(sheet, "data-on", lit !== null && i <= lit));
  };

  return {
    measure() {
      toolTops = toolScreens.map((screen) => boxOf(screen).top);
      heroBox = boxOf(hero);
      firstBox = boxOf(first);
      paintWord(extras.find((extra) => extra.hasAttribute("data-on")) ?? extras[0]);
    },
    frame(frame) {
      const { scroll, trail, height, narrow, halfWidth, halfHeight, footer } = frame;
      const screens = still ? 0 : trail / height;
      const screen: ScreenShape = { halfWidth, halfHeight, narrow };
      const view = spotAt(screens, screen);
      intro.style.opacity = String(1 - clamp(screens * 3.4 - 0.15));
      intro.style.visibility = screens > INTRO_GONE ? "hidden" : "";
      if (!still && scroll < heroBox.height) uncoverText(view, frame);
      pileSheets(frame);

      const blueWindow = !still && scroll < heroBox.height && screens > BLUE_WINDOW_FROM;
      return {
        ...(blueWindow && { header: "blue" as const, track: "blue" as const }),
        skin: [
          // With reduced motion the text behind the spot is plain text on blue below the first screen.
          { box: still ? firstBox : heroBox, pinned: !still, uniforms: skinUniforms(view, narrow) },
          { box: footer, uniforms: skinUniforms(footerView(screen), narrow) },
        ],
      };
    },
  };
}

const CAREER: PageDefinition = { fragment: CAREER_SKIN, createScene: createCareerScene };

export function CareerMotion() {
  return <SkinMotion definition={CAREER} />;
}
