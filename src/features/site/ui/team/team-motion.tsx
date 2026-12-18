"use client";

import { clamp, mix, smooth } from "../../domain/motion";
import { crestPoints, type CrestPoint } from "../../domain/team-waves";
import type { SectionTone } from "../../domain/tones";
import { TEAM_SKIN } from "../../infrastructure/skin/team-skin";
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
import { scatterOf, scatterTransform } from "./letter-scatter";

const NOWHERE: Box = { top: 0, height: 1 };

/** Progress (in screens) at which each wave starts to rise, and how long it takes. */
const WAVES_START_AT = [0.22, 0.34, 0.46];
const WAVE_RISE_LENGTH = 0.5;
/** Beyond the screen edge, so a wave starts and ends out of sight. */
const WAVE_OVERSHOOT = 0.2;
const OUT_OF_SIGHT = -9;
/** From this progress (in screens) the page is paper and the menu follows. */
const MENU_PAPER_AT = 0.9;
const SCROLLBAR_PAPER_AT = 0.85;

/** Centre across, centre along, half width and half height of the body that opens the page. */
function bodyShape({ narrow, onFooter, halfWidth, halfHeight }: Frame): number[] {
  if (narrow) {
    return onFooter ? [0.06, -halfHeight + 0.46, 0.62, 0.34] : [0.08, -halfHeight - 0.02, 0.68, 0.62];
  }
  return [halfWidth * 0.92, -0.02, halfWidth * 0.72, onFooter ? 0.8 : 0.9];
}

/** Height of the three waves: two of skin, then the paper that carries the text. */
function waveLevels({ halfHeight }: Frame, progress: number, hidden: boolean): number[] {
  return WAVES_START_AT.map((startAt) =>
    hidden
      ? OUT_OF_SIGHT
      : mix(
          -halfHeight - WAVE_OVERSHOOT,
          halfHeight + WAVE_OVERSHOOT,
          smooth(clamp((progress - startAt) / WAVE_RISE_LENGTH)),
        ),
  );
}

/** A point of a crest as CSS pixels, measured from the corner of the element that is clipped. */
function pixelOf(point: CrestPoint, frame: Frame, corner: { left: number; top: number }): string {
  const x = window.innerWidth / 2 + point.x * frame.unit - corner.left;
  const y = frame.height / 2 - point.y * frame.unit - corner.top;
  return `${x.toFixed(1)}px ${y.toFixed(1)}px`;
}

/** The first wave covers the opening text as it rises. */
function coverUnderCrest(frame: Frame, level: number, intro: HTMLElement): string {
  if (level < -frame.halfHeight - 0.1) return "";
  const corner = intro.getBoundingClientRect();
  const crest = crestPoints(0, level, frame.seconds, frame.halfWidth)
    .reverse()
    .map((point) => pixelOf(point, frame, corner));
  return `polygon(-50px -50px,calc(100% + 50px) -50px,${crest.join(",")})`;
}

/** The text of the opening shows only below the paper wave, so it rides on it. */
function showBelowCrest(frame: Frame, level: number): string {
  if (level > frame.halfHeight + 0.1) return "";
  const crest = crestPoints(2, level, frame.seconds, frame.halfWidth).map((point) =>
    pixelOf(point, frame, { left: 0, top: 0 }),
  );
  return `polygon(${crest.join(",")},100% 100%,0 100%)`;
}

interface TopicTitle {
  heading: HTMLElement;
  letters: HTMLElement[];
  scatter: ReturnType<typeof scatterOf>;
  box: Box;
  fontSize: number;
}

function createTeamScene(tools: SceneTools): PageScene {
  const { part, parts, boxOf, toneAt, still } = tools;
  const hero = part("hero");
  const intro = part("intro");
  const opening = part("opening");
  const reading = createReading(tools);
  const titles: TopicTitle[] = parts("topic-title").map((title) => {
    const letters = [...title.children] as HTMLElement[];
    return {
      heading: title,
      letters,
      scatter: scatterOf(letters.length),
      box: NOWHERE,
      fontSize: 0,
    };
  });

  let heroBox = NOWHERE;
  let openingBox = NOWHERE;
  /** Height of the part of the page that has the skin behind it. */
  let skinHeight = 1;
  setFlag(hero, "data-armed", !still);

  /** With reduced motion the opening is a block of paper in the flow, so the page has to know where it is. */
  const toneOver = (y: number): SectionTone => {
    const onOpening = still && y > openingBox.top && y < openingBox.top + openingBox.height;
    return onOpening ? "paper" : toneAt(y);
  };

  const gatherLetters = ({ scroll, trail, height }: Frame) => {
    if (still) return;
    titles.forEach(({ letters, scatter, box, fontSize }) => {
      const nearScreen = box.top - scroll <= height * 1.2 && box.top + box.height >= scroll - height * 0.2;
      if (!nearScreen) return;
      const apartness = 1 - smooth(clamp((trail + height - box.top) / (height * 0.62)));
      letters.forEach((letter, i) => {
        letter.style.transform = scatterTransform(scatter[i], apartness, fontSize);
      });
    });
  };

  const fadeIntro = (progress: number) => {
    intro.style.opacity = String(1 - clamp(progress * 1.6 - 0.5));
    intro.style.visibility = progress > 0.8 ? "hidden" : "";
  };

  const moveWaveText = (frame: Frame, levels: number[]) => {
    intro.style.clipPath = coverUnderCrest(frame, levels[0], intro);
    const visible = levels[2] > -frame.halfHeight - 0.1;
    opening.style.visibility = visible ? "visible" : "hidden";
    if (visible) opening.style.clipPath = showBelowCrest(frame, levels[2]);
  };

  return {
    measure() {
      heroBox = boxOf(hero);
      openingBox = boxOf(opening);
      skinHeight = still ? boxOf(intro).height : heroBox.height;
      titles.forEach((title) => {
        title.box = boxOf(title.heading);
        title.fontSize = parseFloat(getComputedStyle(title.heading).fontSize);
      });
      reading.measure();
    },
    frame(frame) {
      const { scroll, trail, height, onFooter } = frame;
      const progress = still ? 0 : trail / height;
      const pastHero = scroll >= heroBox.height;

      fadeIntro(progress);
      gatherLetters(frame);
      reading.update(frame);

      const levels = waveLevels(frame, progress, still || onFooter);
      if (!still && !onFooter) moveWaveText(frame, levels);

      const paperOver = !still && !pastHero;
      const headerTone = onFooter
        ? null
        : paperOver && progress > MENU_PAPER_AT
          ? "paper"
          : scroll < skinHeight
            ? null
            : toneOver(scroll + 34);
      const trackTone = paperOver && progress > SCROLLBAR_PAPER_AT ? "paper" : toneOver(scroll + height / 2);

      return {
        headerTone,
        trackTone,
        skin:
          scroll < skinHeight || onFooter
            ? {
                uniforms: {
                  uPan: [4.7, 5.3],
                  uZoom: frame.narrow ? 1.3 : 1.05,
                  uSpotSize: 0.7,
                  uBody: bodyShape(frame),
                  uWaves: levels,
                },
              }
            : null,
      };
    },
  };
}

const TEAM: PageDefinition = {
  fragment: TEAM_SKIN,
  createScene: createTeamScene,
};

export function TeamMotion() {
  return <SkinMotion definition={TEAM} />;
}
