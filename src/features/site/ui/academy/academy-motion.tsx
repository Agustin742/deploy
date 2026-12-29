"use client";

import { footerView, NO_OPENING, toolScreenAt, type Body, type Opening } from "../../domain/career-steps";
import { clamp, mix, progressAlong, smooth } from "../../domain/motion";
import { ReadingStop } from "../../domain/reading-stop";
import { CAREER_SKIN } from "../../infrastructure/skin/career-skin";
import { setFlag, type Box, type Frame, type PageDefinition, type PageScene, type SceneTools } from "../motion/page-motion";
import { SkinMotion } from "../motion/skin-motion";
import { listenToHand } from "./hand-scroll";

const NOWHERE: Box = { top: 0, height: 1 };

/** The way into the letter, in screens of scroll. */
const INSIDE_AT = 0.52;
/** The text about who it is for is complete here: a strong gesture does not go past it unseen. */
const STOP_AT = 0.78;
/** By then the stroke of the letter is wider than the screen. */
const LARGEST = 70;
/** Where the stroke of the "d" is, measured on the letter. */
const STROKE = { x: 0.9, y: 0.42 };
/** Spots of the skin: small ones while the name has to be read, and grown once inside. */
const SPOTS = { name: 0.42, inside: 0.95 };
/** Light of the skin behind the text about who it is for. */
const LIGHT_BEHIND_TEXT = 0.34;

const toUniform = ({ x, y, size, rim }: Opening): number[] => [x, y, size, rim];

const skinUniforms = (body: Body, narrow: boolean, uSpotSize = SPOTS.inside) => ({
  uPan: [2.1, 7.4],
  uZoom: narrow ? 1.3 : 1.05,
  uSpotSize,
  uBody: [...body],
  uOpeningA: toUniform(NO_OPENING),
  uOpeningB: toUniform(NO_OPENING),
});

/** Skin on the whole screen, lit from its top left corner. */
const everywhere = ({ halfWidth, halfHeight }: Frame): Body => [halfWidth * 0.5, -halfHeight * 1.1, halfWidth * 2.6, halfHeight * 3.4];

function createAcademyScene({ root, part, parts, boxOf, still, signal }: SceneTools): PageScene {
  const hero = part("hero");
  const letters = part("letters");
  const word = part("word");
  const wayIn = part("way-in");
  const intro = part("intro");
  const audience = part("audience");
  const program = part("program");
  const modules = parts("module");
  const numbers = part("numbers");
  // Without live skin the word keeps its painted picture, and nothing moves.
  const alive = !still && !!root.querySelector("canvas")?.getContext("webgl");
  let moduleTops: number[] = [];
  let heroBox = NOWHERE;
  let door = { x: 0, y: 0, toCentreX: 0, toCentreY: 0 };
  const stop = new ReadingStop();
  if (alive) listenToHand(stop, signal);
  // Nothing is hidden until here: without script the page is complete.
  setFlag(hero, "data-armed", alive);
  setFlag(program, "data-armed", true);

  const measureDoor = () => {
    // The offsets ignore the size the word has now.
    let x = wayIn.offsetWidth * STROKE.x;
    let y = wayIn.offsetHeight * STROKE.y;
    for (let e: HTMLElement | null = wayIn; e && e !== letters; e = e.offsetParent as HTMLElement | null) {
      x += e.offsetLeft;
      y += e.offsetTop;
    }
    door = { x: x - word.offsetLeft, y: y - word.offsetTop, toCentreX: window.innerWidth / 2 - x, toCentreY: window.innerHeight / 2 - y };
    word.style.transformOrigin = `${door.x}px ${door.y}px`;
  };

  const goIn = (screens: number) => {
    const progress = clamp(screens / INSIDE_AT);
    const size = LARGEST ** (progress ** 1.25);
    const centred = smooth(progress);
    word.style.transform = progress > 0 ? `translate(${door.toCentreX * centred}px, ${door.toCentreY * centred}px) scale(${size})` : "";
    letters.style.opacity = String(1 - smooth(clamp((progress - 0.9) / 0.1)));
    letters.style.visibility = progress === 1 ? "hidden" : "";
    intro.style.opacity = String(1 - clamp(screens * 6 - 0.2));
    intro.style.visibility = screens > 0.21 ? "hidden" : "";
    const arrived = smooth(clamp((screens - INSIDE_AT) / 0.16));
    audience.style.opacity = String(arrived);
    audience.style.visibility = arrived === 0 ? "hidden" : "visible";
    audience.style.translate = `0 ${(1 - arrived) * 30}px`;
  };

  const lightModule = (scroll: number, height: number) => {
    const lit = toolScreenAt(scroll, moduleTops, height) ?? 0;
    modules.forEach((item, i) => setFlag(item, "data-lit", i === lit));
    numbers.style.setProperty("--at", String(lit));
  };

  return {
    measure() {
      moduleTops = modules.map((item) => boxOf(item).top);
      heroBox = boxOf(hero);
      if (alive) measureDoor();
    },
    frame(frame) {
      const { scroll, trail, height, narrow, halfWidth, halfHeight, footer } = frame;
      const screens = trail / height;
      const stay = alive ? stop.update({ now: performance.now(), scroll, trail, at: Math.round(height * STOP_AT) }) : null;
      if (stay !== null && Math.abs(scroll - stay) >= 1) window.scrollTo({ top: stay, behavior: "instant" });
      if (alive && scroll < heroBox.height) goIn(screens);
      lightModule(scroll, height);

      const pinnedFor = heroBox.height / height - 1;
      const dimmed = smooth(progressAlong(screens, INSIDE_AT - 0.14, 0.28));
      const leaving = smooth(progressAlong(screens, pinnedFor - 0.1, 0.55));
      const uSpotSize = mix(SPOTS.name, SPOTS.inside, smooth(progressAlong(screens, 0.1, INSIDE_AT)));
      const uLight = mix(mix(1, LIGHT_BEHIND_TEXT, dimmed), 0, leaving);
      return {
        skin: [
          ...(alive ? [{ box: heroBox, pinned: true, uniforms: { ...skinUniforms(everywhere(frame), narrow, uSpotSize), uLight } }] : []),
          { box: footer, uniforms: skinUniforms(footerView({ halfWidth, halfHeight, narrow }).body, narrow) },
        ],
      };
    },
  };
}

const ACADEMY_PAGE: PageDefinition = { fragment: CAREER_SKIN, createScene: createAcademyScene };

export function AcademyMotion() {
  return <SkinMotion definition={ACADEMY_PAGE} />;
}
