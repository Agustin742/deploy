"use client";

import { clamp, mix, progressAlong, smooth } from "../../domain/motion";
import { BUSINESS_SKIN } from "../../infrastructure/skin/business-skin";
import { setFlag, type Box, type Frame, type PageDefinition, type PageScene, type SceneTools } from "../motion/page-motion";
import { SkinMotion } from "../motion/skin-motion";

const NOWHERE: Box = { top: 0, height: 1 };

/** Shape of the neck, that the scroll opens: centre across, centre along, half width of the neck, half width of the body. */
function neckShape({ narrow, halfWidth, halfHeight }: Frame, onFooter: boolean, opening = 0): number[] {
  if (onFooter) return narrow ? [0.34 - halfHeight, 0, 0.2, 0.08] : [halfWidth * 0.86, 0, halfWidth * 0.62, halfWidth * 0.3];
  return narrow
    ? [mix(0.165 - halfHeight, 0, opening), 0.06 * (1 - opening), mix(0.03, 1.7, opening), mix(0.24, 2, opening)]
    : [
        mix(halfWidth * 0.62, 0, opening),
        mix(-0.03, 0, opening),
        mix(0.045, 2.2, opening),
        mix(halfWidth * 0.5, 2.6, opening),
      ];
}

function createBusinessScene({ part, parts, boxOf, still }: SceneTools): PageScene {
  const hero = part("hero");
  const intro = part("intro");
  const handOver = part("hand-over");
  const tasks = parts("task");
  let heroBox = NOWHERE;
  let taskBoxes: Box[] = [];
  setFlag(handOver, "data-armed", !still);

  return {
    measure() {
      heroBox = boxOf(hero);
      taskBoxes = tasks.map(boxOf);
    },
    frame(frame) {
      const { scroll, trail, height, narrow, footer } = frame;
      const progress = still ? 0 : progressAlong(trail, 0, heroBox.height - height);
      intro.style.opacity = String(1 - clamp(progress * 6 - 0.2));
      intro.style.visibility = progress > 0.25 ? "hidden" : "";
      tasks.forEach((task, i) => {
        if (taskBoxes[i].top + taskBoxes[i].height / 2 - scroll < height * 0.7) setFlag(task, "data-lit", true);
      });
      const shared = { uPan: [4.3, 5.5], uZoom: narrow ? 1.3 : 1.05, uSpotSize: 0.95, uLyingDown: narrow ? 1 : 0 };
      const opened = scroll > heroBox.height * 0.4 && scroll < heroBox.height - height * 0.5;
      return {
        // The skin fills the screen: the menu stops floating over it.
        ...(opened && { header: "night" as const }),
        skin: [
          { box: heroBox, pinned: true, uniforms: { ...shared, uNeck: neckShape(frame, false, smooth(clamp((progress - 0.08) * 1.5))) } },
          { box: footer, uniforms: { ...shared, uNeck: neckShape(frame, true) } },
        ],
      };
    },
  };
}

const BUSINESS: PageDefinition = { fragment: BUSINESS_SKIN, createScene: createBusinessScene };

export function BusinessMotion() {
  return <SkinMotion definition={BUSINESS} />;
}
