"use client";

import { footerPose } from "../../domain/home-poses";
import { HOME_SKIN } from "../../infrastructure/skin/home-skin";
import type { PageDefinition, PageScene, SceneTools } from "../motion/page-motion";
import { poseUniforms } from "../motion/pose-follower";
import { SkinMotion } from "../motion/skin-motion";
import { createEventsScenes } from "./events-scenes";

/** The calendar takes the page; the skin only waits behind the close, like on the rest of the site. */
function createEventsPageScene(tools: SceneTools): PageScene {
  const scenes = createEventsScenes(tools);
  return {
    measure: scenes.measure,
    anchorTop: scenes.anchorTop,
    dispose: scenes.dispose,
    frame(frame) {
      const wall = scenes.update(frame) ?? undefined;
      return {
        header: wall,
        track: wall,
        skin: [{ box: frame.footer, uniforms: poseUniforms(footerPose(frame.halfWidth / frame.halfHeight)) }],
      };
    },
  };
}

const EVENTS: PageDefinition = { fragment: HOME_SKIN, createScene: createEventsPageScene, handOnTouch: true };

export function EventsMotion() {
  return <SkinMotion definition={EVENTS} />;
}
