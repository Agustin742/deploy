"use client";

import { eventPose } from "../../domain/event-poses";
import { footerPose } from "../../domain/home-poses";
import { HOME_SKIN } from "../../infrastructure/skin/home-skin";
import type { PageDefinition, PageScene, SceneTools } from "../motion/page-motion";
import { createPoseFollower } from "../motion/pose-follower";
import { SkinMotion } from "../motion/skin-motion";
import { createEventsScenes } from "./events-scenes";

function createEventsPageScene(tools: SceneTools): PageScene {
  const scenes = createEventsScenes(tools);
  const follower = createPoseFollower(eventPose(0, window.innerWidth / window.innerHeight));
  let wasOnEvents = true;
  return {
    measure: scenes.measure,
    anchorTop: scenes.anchorTop,
    frame(frame) {
      const aspect = frame.halfWidth / frame.halfHeight;
      const state = scenes.update(frame);
      const onEvents = state !== null && !frame.onFooter;
      if (onEvents) follower.aim(eventPose(state.index, aspect), !wasOnEvents);
      else if (frame.onFooter) follower.aim(footerPose(aspect), true);
      wasOnEvents = onEvents;
      return {
        headerTone: null,
        trackTone: "night",
        skin:
          onEvents || frame.onFooter
            ? { uniforms: { ...follower.uniforms(frame.dt, 0), uPaper: 0, ...(onEvents && { uLight: state.light }) } }
            : null,
      };
    },
  };
}

const EVENTS: PageDefinition = { fragment: HOME_SKIN, createScene: createEventsPageScene, handOnTouch: true };

export function EventsMotion() {
  return <SkinMotion definition={EVENTS} />;
}
