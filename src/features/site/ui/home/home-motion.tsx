"use client";

import { fullPose, footerPose, heroPose, scenePose } from "../../domain/home-poses";
import { clamp, progressAlong, smooth } from "../../domain/motion";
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
import { createPoseFollower } from "../motion/pose-follower";
import { createReading } from "../motion/reading";
import { SkinMotion } from "../motion/skin-motion";
import { createMagneticLink } from "./magnetic-link";
import { createMethodStairs } from "./method-stairs";
import { isOpening, playOpening } from "./opening";
import { trackPointer } from "./pointer";
import { createTitleLetters } from "./title-letters";
import { createWaysScenes, type WaysState } from "./ways-scenes";

/** How far the white has closed, and the picture opened, when they reach the menu. */
const PAPER_UNDER_MENU_AT = 0.4;
const SKIN_UNDER_MENU_AT = 0.93;
/** How far the last scene has left, in screens, when its text reaches the menu. */
const TEXT_UNDER_MENU_AT = 0.08;

const NOWHERE: Box = { top: 0, height: 1 };

function createHomeScene(tools: SceneTools): PageScene {
  const { root, part, parts, boxOf, toneAt, still, touch, signal } = tools;
  const header = part("header");
  const hero = part("hero");
  const stage = part("stage");
  const title = part("title");
  const statement = part("statement");
  const statementText = part("reading");
  const work = part("work");
  const team = part("team");
  const footer = part("footer");
  const doors = parts("door");

  const pointer = trackPointer(signal);
  const ways = createWaysScenes(tools);
  const letters = createTitleLetters(title, pointer, !still && !touch);
  const stairs = createMethodStairs(tools);
  const reading = createReading(tools, (_, height) => ({
    // The text is already in the middle: once the white closes it is lit to the end, wherever the scroll stops.
    start: statementBox.top + height * 0.05,
    length: height * 0.1,
  }));
  const attractLink = createMagneticLink(part("footer-content").querySelector("a")!, pointer);

  let heroBox = NOWHERE;
  let statementBox = NOWHERE;
  let workBox = NOWHERE;
  let teamBox = NOWHERE;
  let footerTop = Infinity;
  let doorBoxes: Box[] = [];
  let writtenWay = stage.dataset.way;
  let wasInWays = false;

  const aspect = () => window.innerWidth / window.innerHeight;
  const opening = isOpening();
  /** The skin takes its place in the first screen, and the page answers to the person. */
  let placed = !opening;
  let ready = !opening;
  const follower = createPoseFollower(opening ? fullPose(aspect(), false) : heroPose(0, aspect()));

  const measure = () => {
    ways.measure(window.innerHeight, work);
    heroBox = boxOf(hero);
    statementBox = boxOf(statement);
    workBox = boxOf(work);
    teamBox = boxOf(team);
    footerTop = boxOf(footer).top;
    doorBoxes = doors.map(boxOf);
    letters.measure();
    stairs.measure();
    reading.measure();
  };

  if (opening) {
    playOpening({
      canvas: part("skin"),
      words: parts("opening-word"),
      titleLines: [...title.children] as HTMLElement[],
      aside: part("aside"),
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

  // Hover on the doors answers to a real move of the mouse, never to the page passing under it.
  setFlag(root, "data-hand", !touch);
  if (!touch) {
    window.addEventListener("pointermove", () => setFlag(root, "data-hand", true), { passive: true, signal });
    window.addEventListener("scroll", () => setFlag(root, "data-hand", false), { passive: true, signal });
  }

  const moveContent = (frame: Frame, progress: number) => {
    const { trail, height, narrow, onFooter, footerProgress } = frame;
    stage.style.opacity = String(1 - clamp(progress * 6));
    stage.style.visibility = progress > 0.2 ? "hidden" : "";
    setFlag(statement, "data-solid", progress >= 0.999);
    statementText.style.opacity = String(still ? 1 : clamp((progress - 0.8) * 6));
    reading.update(frame);
    stairs.update(frame);
    doors.forEach((door, i) => {
      const start = doorBoxes[i].top - height * (0.92 - (narrow ? 0 : i * 0.12));
      const opened = still ? 1 : smooth(progressAlong(trail, start, height * 0.55)) * 0.65 + 0.35;
      door.style.setProperty("--opened", String(opened));
    });
    if (stage.dataset.way !== writtenWay) {
      writtenWay = stage.dataset.way;
      letters.measure();
    }
    if (progress < 0.2 && ready) letters.update(frame);
    if (!touch && !still && onFooter && footerProgress > 0.5) attractLink(frame);
  };

  /** The menu takes the colour of what passes under it, and none over the skin. */
  const headerTone = ({ scroll }: Frame, progress: number, state: WaysState): FrameResult["headerTone"] => {
    const under = scroll + MENU_MIDDLE_PX;
    if (under > footerTop) return null;
    if (under > workBox.top) return toneAt(under);
    if (!ways.pinned) return under > ways.box.top ? "night" : under > statementBox.top ? "paper" : null;
    if (state.leaving > TEXT_UNDER_MENU_AT) return "night";
    if (state.inside && state.opened > SKIN_UNDER_MENU_AT) return null;
    return progress > PAPER_UNDER_MENU_AT ? "paper" : null;
  };

  const trackTone = ({ scroll, height, onFooter }: Frame, progress: number, state: WaysState): FrameResult["trackTone"] => {
    const middle = scroll + height / 2;
    const inside = (box: Box) => middle > box.top && middle < box.top + box.height;
    if (onFooter || middle > teamBox.top) return toneAt(middle);
    if (!ways.pinned) return inside(statementBox) ? "paper" : "night";
    const overPaper = middle < ways.box.top + ways.box.height && progress >= 0.6 && !(state.inside && state.opened > 0.9);
    return overPaper ? "paper" : "night";
  };

  const aimSkin = ({ onFooter }: Frame, state: WaysState) => {
    if (state.inside) {
      const pose = state.scene < 0 ? fullPose(aspect(), state.atLast) : scenePose(state.scene, aspect());
      follower.aim(pose, !wasInWays);
    } else if (onFooter) follower.aim(footerPose(aspect()), true);
    else follower.aim(placed ? heroPose(Number(stage.dataset.way), aspect()) : fullPose(aspect(), false), wasInWays || still);
    wasInWays = state.inside;
  };

  return {
    measure,
    anchorTop: ways.anchorTop,
    frame(frame) {
      const { scroll, trail, height, dt, onFooter } = frame;
      const progress = still ? 0 : progressAlong(trail, 0, heroBox.height - height);
      const state = ways.update(frame);
      moveContent(frame, progress);
      setFlag(header, "data-gone", !ready);
      // The scenes fill the screen with lit skin: there the menu needs its shade.
      setFlag(header, "data-bare", !state.inside && progress < 0.02);
      aimSkin(frame, state);

      const skinVisible = state.inside ? state.area !== null && state.light > 0 : scroll < heroBox.height - height * 0.4 || onFooter;
      return {
        headerTone: headerTone(frame, progress, state),
        trackTone: trackTone(frame, progress, state),
        skin: skinVisible
          ? {
              uniforms: {
                ...follower.uniforms(dt, state.leaving * 1.1),
                ...(state.inside && { uLight: state.light }),
                uPaper: (state.inside && progress > 0.999) || onFooter ? 0 : progress,
              },
              area: state.area ?? undefined,
            }
          : null,
      };
    },
  };
}

const HOME: PageDefinition = { fragment: HOME_SKIN, createScene: createHomeScene, handOnTouch: true };

export function HomeMotion() {
  return <SkinMotion definition={HOME} />;
}
