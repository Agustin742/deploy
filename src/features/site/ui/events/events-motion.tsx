"use client";

import { footerPose } from "../../domain/home-poses";
import { HOME_SKIN } from "../../infrastructure/skin/home-skin";
import type { PageDefinition, PageScene, SceneTools } from "../motion/page-motion";
import { createPoseFollower } from "../motion/pose-follower";
import { SkinMotion } from "../motion/skin-motion";
import { createEventsScenes } from "./events-scenes";

/** The calendar takes the page; the skin only waits behind the close, like on the rest of the site. */
function createEventsPageScene(tools: SceneTools): PageScene {
  const scenes = createEventsScenes(tools);
  const follower = createPoseFollower(footerPose(window.innerWidth / window.innerHeight));
  return {
    measure: scenes.measure,
    anchorTop: scenes.anchorTop,
    dispose: scenes.dispose,
    frame(frame) {
      const wall = scenes.update(frame);
      follower.aim(footerPose(frame.halfWidth / frame.halfHeight), true);
      return {
        headerTone: wall,
        trackTone: wall ?? "night",
        skin: frame.onFooter ? { uniforms: { ...follower.uniforms(frame.dt, 0), uPaper: 0 } } : null,
      };
    },
  };
}

const EVENTS: PageDefinition = { fragment: HOME_SKIN, createScene: createEventsPageScene, handOnTouch: true };

export function EventsMotion() {
  return <SkinMotion definition={EVENTS} />;
}
