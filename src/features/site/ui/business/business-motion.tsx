"use client";

import { clamp, mix, progressAlong, smooth } from "../../domain/motion";
import { BUSINESS_SKIN } from "../../infrastructure/skin/business-skin";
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
import { createTopicLetters } from "./topic-letters";

const NOWHERE: Box = { top: 0, height: 1 };

/** Shape of the neck: centre across, centre along, half width of the neck, half width of the body. */
function neckShape({ narrow, onFooter, halfWidth, halfHeight }: Frame, opening: number): number[] {
  if (onFooter) {
    return narrow ? [0.34 - halfHeight, 0, 0.2, 0.08] : [halfWidth * 0.86, 0, halfWidth * 0.62, halfWidth * 0.3];
  }
  return narrow
    ? [mix(0.165 - halfHeight, 0, opening), 0.06 * (1 - opening), mix(0.03, 1.7, opening), mix(0.24, 2, opening)]
    : [
        mix(halfWidth * 0.62, 0, opening),
        mix(-0.03, 0, opening),
        mix(0.045, 2.2, opening),
        mix(halfWidth * 0.5, 2.6, opening),
      ];
}

function createBusinessScene(tools: SceneTools): PageScene {
  const { part, parts, boxOf, toneAt, still } = tools;
  const hero = part("hero");
  const intro = part("intro");
  const thoughtsSection = part("thoughts");
  const thoughts = parts("thought");
  const change = part("change");
  const handOver = part("hand-over");
  const tasks = parts("task");
  const readings = parts("reading").map((section) => createReading(tools, undefined, section));
  const topicLetters = createTopicLetters(tools);

  let heroBox = NOWHERE;
  let thoughtsBox = NOWHERE;
  let changeBox = NOWHERE;
  let thoughtBoxes: Box[] = [];
  let taskBoxes: Box[] = [];
  setFlag(thoughtsSection, "data-armed", !still);
  setFlag(handOver, "data-armed", !still);

  const moveContent = (frame: Frame, progress: number) => {
    const { trail, height } = frame;
    intro.style.opacity = String(1 - clamp(progress * 6 - 0.2));
    intro.style.visibility = progress > 0.25 ? "hidden" : "";
    thoughts.forEach((thought, i) => {
      const middle = thoughtBoxes[i].top + thoughtBoxes[i].height / 2 - trail;
      setFlag(thought, "data-lit", still || (middle < height * 0.72 && middle > height * 0.12));
    });
    readings.forEach((reading) => reading.update(frame));
    topicLetters.update(frame);
    const opened = still ? 1 : smooth(progressAlong(trail, changeBox.top - height * 0.95, height * 0.6));
    change.style.setProperty("--opened", String(opened));
    tasks.forEach((task, i) => {
      setFlag(task, "data-lit", still || taskBoxes[i].top + taskBoxes[i].height / 2 - trail < height * 0.62);
    });
  };

  return {
    measure() {
      heroBox = boxOf(hero);
      thoughtsBox = boxOf(thoughtsSection);
      changeBox = boxOf(change);
      thoughtBoxes = thoughts.map(boxOf);
      taskBoxes = tasks.map(boxOf);
      readings.forEach((reading) => reading.measure());
      topicLetters.measure();
    },
    frame(frame) {
      const { scroll, trail, height, narrow, onFooter } = frame;
      const progress = still ? 0 : progressAlong(trail, 0, heroBox.height - height);
      moveContent(frame, progress);

      const overSkin = scroll < heroBox.height * 0.4 || onFooter;
      // Once the flat lime covers the screen there is no skin to paint.
      const skinVisible = scroll < thoughtsBox.top || onFooter;
      return {
        headerTone: overSkin ? null : toneAt(scroll + 34),
        trackTone: toneAt(scroll + height / 2),
        skin: skinVisible
          ? {
              uniforms: {
                uPan: [4.3, 5.5],
                uZoom: narrow ? 1.3 : 1.05,
                uSpotSize: 0.95,
                uNeck: neckShape(frame, smooth(clamp((progress - 0.08) * 1.5))),
                uLyingDown: narrow ? 1 : 0,
              },
            }
          : null,
      };
    },
  };
}

const BUSINESS: PageDefinition = { fragment: BUSINESS_SKIN, createScene: createBusinessScene };

export function BusinessMotion() {
  return <SkinMotion definition={BUSINESS} />;
}
