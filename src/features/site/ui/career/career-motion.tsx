"use client";

import {
  footerView,
  NO_OPENING,
  rimOutline,
  spotAt,
  toolScreenAt,
  type Opening,
  type ScreenShape,
  type SpotView,
} from "../../domain/career-steps";
import { clamp, mix, progressAlong, smooth } from "../../domain/motion";
import { CAREER_SKIN } from "../../infrastructure/skin/career-skin";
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
const SPOT_SIZE = 0.95;
/** Where the skin is looked at. */
const SKIN_PAN = [2.1, 7.4];
/** A pointer that moves less than this did not really move: scrolling makes the browser report it anyway. */
const REAL_MOVE_PX = 3;
/** The intro is gone after this many screens. */
const INTRO_GONE = 0.36;
/** From this screen on the whole window is blue, so the menu and the scrollbar are too. */
const BLUE_WINDOW_FROM = 0.75;

const toUniform = ({ x, y, size, rim }: Opening): number[] => [x, y, size, rim];

function createCareerScene(tools: SceneTools): PageScene {
  const { part, parts, boxOf, toneAt, still, touch, signal } = tools;
  const hero = part("hero");
  const first = part("first");
  const intro = part("intro");
  const behindSpot = part("behind-spot");
  const desk = part("desk");
  const toolScreens = parts("tool-screen");
  const sheets = parts("sheet");
  const extrasSection = part("extras");
  const extras = parts("extra");
  const gift = part("gift");

  let heroBox = NOWHERE;
  let firstBox = NOWHERE;
  let giftBox = NOWHERE;
  let toolBoxes: Box[] = [];
  let extraBoxes: Box[] = [];

  // Nothing is dimmed or hidden until here: without script the page is complete.
  setFlag(hero, "data-armed", !still);
  setFlag(desk, "data-armed", true);
  setFlag(extrasSection, "data-armed", true);

  const lightExtra = (lit: HTMLElement | undefined) => extras.forEach((extra) => setFlag(extra, "data-on", extra === lit));
  lightExtra(extras[0]);

  // Only a real move of the mouse lights a service, never the scroll.
  let lastX = -1;
  let lastY = -1;
  window.addEventListener(
    "pointermove",
    (event) => {
      if (touch || Math.hypot(event.clientX - lastX, event.clientY - lastY) < REAL_MOVE_PX) return;
      lastX = event.clientX;
      lastY = event.clientY;
      const under = (event.target as Element).closest?.<HTMLElement>('[data-part="extra"]');
      if (under) lightExtra(under);
    },
    { passive: true, signal },
  );
  extras.forEach((extra) => extra.addEventListener("focusin", () => lightExtra(extra), { signal }));

  /** The outline the shader draws, so the text is cut exactly where the opening ends. */
  const outlineOf = ({ x, y, size }: Opening, { unit, height, seconds }: Frame) =>
    rimOutline(size * unit, window.innerWidth / 2 + x * unit, height / 2 - y * unit, seconds);

  const uncoverText = ({ text, opening }: SpotView, frame: Frame) => {
    behindSpot.style.visibility = text.shown ? "visible" : "hidden";
    behindSpot.style.clipPath = text.cut ? outlineOf(opening, frame) : "";
  };

  const fadeIntro = (screens: number) => {
    intro.style.opacity = String(1 - clamp(screens * 3.4 - 0.15));
    intro.style.visibility = screens > INTRO_GONE ? "hidden" : "";
  };

  /** The free review is a lime spot that grows as it comes up. */
  const growGift = ({ scroll, trail, height }: Frame) => {
    if (Math.abs(scroll - giftBox.top) >= height * 1.5) return;
    const arrived = still ? 1 : smooth(progressAlong(trail, giftBox.top - height, height * 0.75));
    gift.style.setProperty("--grown", mix(0.55, 1, arrived).toFixed(4));
  };

  const lightTool = ({ scroll, height }: Frame) => {
    const lit = toolScreenAt(
      scroll,
      toolBoxes.map((box) => box.top),
      height,
    );
    toolScreens.forEach((screen, i) => setFlag(screen, "data-lit", i === (lit ?? 0)));
    sheets.forEach((sheet, i) => setFlag(sheet, "data-on", lit !== null && i <= lit));
  };

  /** Where there is no mouse to point at a service, the one in the middle of the screen is lit. */
  const lightExtraInTheMiddle = ({ scroll, height, narrow }: Frame) => {
    if (!narrow && !touch) return;
    extras.forEach((extra, i) => {
      const { top, height: boxHeight } = extraBoxes[i];
      setFlag(extra, "data-on", top - scroll < height * 0.55 && top + boxHeight - scroll > height * 0.55);
    });
  };

  const skinUniforms = (frame: Frame, view: SpotView, screen: ScreenShape) => {
    const { body, opening } = frame.onFooter ? footerView(screen) : view;
    return {
      uPan: SKIN_PAN,
      uZoom: frame.narrow ? 1.3 : 1.05,
      uSpotSize: SPOT_SIZE,
      uBody: [...body],
      uOpeningA: toUniform(opening),
      uOpeningB: toUniform(NO_OPENING),
      // On the footer the shared engine lights the skin as the closing comes up.
      ...(frame.onFooter ? {} : { uLight: 1 }),
    };
  };

  return {
    measure() {
      heroBox = boxOf(hero);
      firstBox = boxOf(first);
      giftBox = boxOf(gift);
      toolBoxes = toolScreens.map(boxOf);
      extraBoxes = extras.map(boxOf);
    },
    frame(frame) {
      const { scroll, trail, height, narrow, onFooter, halfWidth, halfHeight } = frame;
      const screens = still ? 0 : trail / height;
      const screen: ScreenShape = { halfWidth, halfHeight, narrow };
      const view = spotAt(screens, screen);

      fadeIntro(screens);
      if (!still && !onFooter) uncoverText(view, frame);
      growGift(frame);
      lightTool(frame);
      lightExtraInTheMiddle(frame);

      // With reduced motion the text behind the spot is plain text on blue below the first screen.
      const openingHeight = still ? firstBox.height : heroBox.height;
      const overSkin = scroll < openingHeight || onFooter;
      const blueWindow = !still && !onFooter && scroll < heroBox.height && screens > BLUE_WINDOW_FROM;
      return {
        headerTone: blueWindow ? "blue" : overSkin ? null : toneAt(scroll + 34),
        trackTone: blueWindow ? "blue" : toneAt(scroll + height / 2),
        skin: overSkin ? { uniforms: skinUniforms(frame, view, screen) } : null,
      };
    },
  };
}

const CAREER: PageDefinition = { fragment: CAREER_SKIN, createScene: createCareerScene };

export function CareerMotion() {
  return <SkinMotion definition={CAREER} />;
}
