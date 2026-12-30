"use client";

import { footerPose, fullPose, heroPose, scenePose } from "../../domain/home-poses";
import { HOME_SKIN } from "../../infrastructure/skin/home-skin";
import {
  MENU_MIDDLE_PX,
  setFlag,
  type Box,
  type Frame,
  type FrameResult,
  type PageDefinition,
  type PageScene,
  type SceneTools,
} from "../motion/page-motion";
import { createPoseFollower, poseUniforms } from "../motion/pose-follower";
import { SkinMotion } from "../motion/skin-motion";
import { createMagneticLink } from "./magnetic-link";
import { followMethodSteps } from "./method-steps";
import { isOpening, playOpening } from "./opening";
import { trackPointer } from "./pointer";
import { createTitleLetters } from "./title-letters";
import { createWaysScenes, type WaysState } from "./ways-scenes";

/** How far the picture has opened when it reaches the menu. */
const SKIN_UNDER_MENU_AT = 0.93;
/** How far the last scene has left, in screens, when its text reaches the menu. */
const TEXT_UNDER_MENU_AT = 0.08;

const NOWHERE: Box = { top: 0, height: 1 };

function createHomeScene(tools: SceneTools): PageScene {
  const { root, part, parts, boxOf, still, touch, signal } = tools;
  const header = part("header");
  const hero = part("hero");
  const stage = part("stage");
  const title = part("title");
  const ways = createWaysScenes(tools);

  const pointer = trackPointer(signal);
  const letters = createTitleLetters(title, pointer, !still && !touch);
  const attractLink = createMagneticLink(part("footer-content").querySelector("a")!, pointer);
  const aspect = () => window.innerWidth / window.innerHeight;
  const opening = isOpening();
  /** The skin takes its place in the first screen, and the page answers to the person. */
  let placed = !opening;
  let ready = !opening;
  const heroSkin = createPoseFollower(opening ? fullPose(aspect(), false) : heroPose(0, aspect()));
  const waysSkin = createPoseFollower(fullPose(aspect(), false));
  let wasInWays = false;

  let heroBox = NOWHERE;
  let writtenWay = stage.dataset.way;

  if (!touch) followMethodSteps(parts("method-step"), signal);

  // Hover on the doors answers to a real move of the mouse, never to the page passing under it.
  setFlag(root, "data-hand", !touch);
  if (!touch) {
    window.addEventListener("pointermove", () => setFlag(root, "data-hand", true), { passive: true, signal });
    window.addEventListener("scroll", () => setFlag(root, "data-hand", false), { passive: true, signal });
  }

  const measure = () => {
    ways.measure(window.innerHeight);
    heroBox = boxOf(hero);
    letters.measure();
  };

  if (opening) {
    playOpening({
      canvas: part("skin"),
      words: parts("opening-word"),
      titleLines: [...title.children] as HTMLElement[],
      header,
      brand: part("brand").querySelector("span")!,
      links: [part("what"), ...parts("need")],
      spring: getComputedStyle(root).getPropertyValue("--spring"),
      signal,
      onTravel: () => {
        placed = true;
      },
    }).then(() => {
      ready = true;
      if (!signal.aborted) measure();
    });
  }

  /** While the picture is still small, what surrounds it is the white page. */
  const waysTones = ({ scroll, height }: Frame, state: WaysState): Pick<FrameResult, "header" | "track"> => {
    const inside = (y: number) => y >= ways.box.top && y < ways.box.top + ways.box.height;
    const overMenu = state.leaving > TEXT_UNDER_MENU_AT ? "night" : state.opened > SKIN_UNDER_MENU_AT ? null : "paper";
    return {
      ...(inside(scroll + MENU_MIDDLE_PX) && { header: overMenu }),
      ...(inside(scroll + height / 2) && { track: state.opened > 0.9 ? "night" : "paper" }),
    };
  };

  const aimWays = (state: WaysState) => {
    if (state.inside) {
      waysSkin.aim(state.scene < 0 ? fullPose(aspect(), state.atLast) : scenePose(state.scene, aspect()), !wasInWays);
    }
    wasInWays = state.inside;
  };

  return {
    measure,
    anchorTop: ways.anchorTop,
    frame(frame) {
      const { scroll, height, dt, footer } = frame;
      const state = ways.update(frame);
      if (stage.dataset.way !== writtenWay) {
        writtenWay = stage.dataset.way;
        letters.measure();
      }
      if (ready && scroll < heroBox.height) letters.update(frame);
      if (!touch && !still && scroll > footer.top - height / 2) attractLink(frame);
      setFlag(header, "data-gone", !placed);
      // At the top the menu needs no shade: the title is far below it.
      setFlag(header, "data-bare", scroll < height * 0.02);

      heroSkin.aim(placed ? heroPose(Number(stage.dataset.way), aspect()) : fullPose(aspect(), false), still);
      aimWays(state);
      return {
        ...(state.inside && waysTones(frame, state)),
        skin: [
          { box: heroBox, uniforms: heroSkin.uniforms(dt) },
          ...(state.inside ? [{ box: ways.box, pinned: true, uniforms: { ...waysSkin.uniforms(dt), uLight: state.light } }] : []),
          { box: footer, uniforms: poseUniforms(footerPose(aspect())) },
        ],
      };
    },
  };
}

const HOME: PageDefinition = { fragment: HOME_SKIN, createScene: createHomeScene, handOnTouch: true };

export function HomeMotion() {
  return <SkinMotion definition={HOME} />;
}
