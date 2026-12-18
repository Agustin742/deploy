"use client";

import { footerPose, heroPose, type SkinPose } from "../../domain/home-poses";
import { HOME_SKIN, HOME_TONES } from "../../infrastructure/skin/home-skin";
import type { Box, Frame, PageDefinition, PageScene, SceneTools } from "../motion/page-motion";
import { SkinMotion } from "../motion/skin-motion";

/** The round body of the home, with another piece of skin. */
const uniformsOf = ({ zoom, spotSize, pan, body, light, tone }: SkinPose) => ({
  uZoom: zoom,
  uSpotSize: spotSize,
  uPan: [...pan],
  uBody: [...body],
  uLightSource: [...light],
  uToneMix: HOME_TONES.map((t) => (t === tone ? 1 : 0)),
  uPaper: 0,
});

function poseOf({ onFooter, halfWidth, halfHeight }: Frame): SkinPose {
  const aspect = halfWidth / halfHeight;
  return onFooter ? footerPose(aspect) : heroPose(2, aspect);
}

function createEventsScene({ part, boxOf, toneAt }: SceneTools): PageScene {
  const hero = part("hero");
  let heroBox: Box = { top: 0, height: 1 };
  return {
    measure() {
      heroBox = boxOf(hero);
    },
    frame(frame) {
      const { scroll, height, onFooter } = frame;
      const overSkin = scroll + 34 < heroBox.height || onFooter;
      return {
        headerTone: overSkin ? null : toneAt(scroll + 34),
        trackTone: toneAt(scroll + height / 2),
        skin: scroll < heroBox.height || onFooter ? { uniforms: uniformsOf(poseOf(frame)) } : null,
      };
    },
  };
}

const EVENTS: PageDefinition = { fragment: HOME_SKIN, createScene: createEventsScene, handOnTouch: true };

export function EventsMotion() {
  return <SkinMotion definition={EVENTS} />;
}
