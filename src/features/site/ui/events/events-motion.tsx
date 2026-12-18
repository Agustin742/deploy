"use client";

import { footerPose } from "../../domain/home-poses";
import { HOME_SKIN, HOME_TONES } from "../../infrastructure/skin/home-skin";
import type { Uniforms } from "../../infrastructure/skin/webgl-program";
import type { PageDefinition, PageScene, SceneTools } from "../motion/page-motion";
import { SkinMotion } from "../motion/skin-motion";

/** The round body that closes the home, at the end of this page too. */
function closingSkin(aspect: number): Uniforms {
  const { zoom, spotSize, pan, body, light, tone } = footerPose(aspect);
  return {
    uZoom: zoom,
    uSpotSize: spotSize,
    uPan: [...pan],
    uBody: [...body],
    uLightSource: [...light],
    uToneMix: HOME_TONES.map((t) => (t === tone ? 1 : 0)),
    uPaper: 0,
  };
}

/** The events come first, on flat lime: the live skin only appears at the end. */
function createEventsScene({ toneAt }: SceneTools): PageScene {
  return {
    measure() {},
    frame({ scroll, height, onFooter, halfWidth, halfHeight }) {
      return {
        headerTone: onFooter ? null : toneAt(scroll + 34),
        trackTone: toneAt(scroll + height / 2),
        skin: onFooter ? { uniforms: closingSkin(halfWidth / halfHeight) } : null,
      };
    },
  };
}

const EVENTS: PageDefinition = { fragment: HOME_SKIN, createScene: createEventsScene, handOnTouch: true };

export function EventsMotion() {
  return <SkinMotion definition={EVENTS} />;
}
