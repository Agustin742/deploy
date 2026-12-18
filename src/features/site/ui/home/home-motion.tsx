"use client";

import { fullPose, footerPose, heroPose, scenePose, type SkinPose } from "../../domain/home-poses";
import { clamp, progressAlong, smooth, Spring, type SpringFeel } from "../../domain/motion";
import { HOME_SKIN, HOME_TONES } from "../../infrastructure/skin/home-skin";
import type { Uniforms } from "../../infrastructure/skin/webgl-program";
import {
  setFlag,
  type Box,
  type Frame,
  type FrameResult,
  type PageDefinition,
  type PageScene,
  type SceneTools,
} from "../motion/page-motion";
import { createReading } from "../motion/reading";
import { SkinMotion } from "../motion/skin-motion";
import { createMagneticLink } from "./magnetic-link";
import { createMethodStairs } from "./method-stairs";
import { isOpening, playOpening } from "./opening";
import { trackPointer } from "./pointer";
import { createTitleLetters } from "./title-letters";
import { createWaysScenes, type WaysState } from "./ways-scenes";
import { createWorkWindow } from "./work-window";

const NOWHERE: Box = { top: 0, height: 1 };
/** Slower than the scroll: the skin changes place like something heavy. */
const BODY_FEEL: SpringFeel = { stiffness: 26, damping: 11.5, mass: 0.8 };

/** Moves the skin from one pose to the next. */
function createPoseFollower(first: SkinPose) {
  const flatten = (pose: SkinPose) => [
    pose.zoom,
    pose.spotSize,
    ...pose.pan,
    ...pose.body,
    ...pose.light,
    ...HOME_TONES.map((tone) => (tone === pose.tone ? 1 : 0)),
  ];
  const springs = flatten(first).map((value) => new Spring(value, BODY_FEEL));

  return {
    aim(pose: SkinPose, immediately: boolean) {
      flatten(pose).forEach((value, i) => {
        if (immediately) springs[i].jumpTo(value);
        else springs[i].target = value;
      });
    },
    uniforms(dt: number, sinking: number): Uniforms {
      const [zoom, spotSize, panX, panY, bodyX, bodyY, radius, lightX, lightY, ...toneMix] = springs.map((s) => s.advance(dt));
      return {
        uZoom: zoom,
        uSpotSize: spotSize,
        uPan: [panX, panY],
        uBody: [bodyX, bodyY - sinking, radius],
        uLightSource: [lightX, lightY],
        uToneMix: toneMix,
      };
    },
  };
}

function createHomeScene(tools: SceneTools): PageScene {
  const { root, part, parts, boxOf, toneAt, still, touch, signal } = tools;
  const header = part("header");
  const hero = part("hero");
  const stage = part("stage");
  const title = part("title");
  const statement = part("statement");
  const statementText = part("reading");
  const work = part("work");
  const method = part("method");
  const team = part("team");
  const doors = parts("door");

  const pointer = trackPointer(signal);
  const ways = createWaysScenes(tools);
  const letters = createTitleLetters(title, pointer, !still && !touch);
  const workWindow = createWorkWindow(tools, pointer);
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
  let methodBox = NOWHERE;
  let teamBox = NOWHERE;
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
    methodBox = boxOf(method);
    teamBox = boxOf(team);
    doorBoxes = doors.map(boxOf);
    letters.measure();
    workWindow.measure();
    stairs.measure();
    reading.measure();
  };

  if (opening) {
    playOpening({
      canvas: part("skin"),
      words: parts("opening-word"),
      titleLines: [...title.children] as HTMLElement[],
      aside: part("aside"),
      links: parts("need"),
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

  const moveContent = (frame: Frame, progress: number, inWork: boolean) => {
    const { trail, height, narrow, onFooter, footerProgress } = frame;
    stage.style.opacity = String(1 - clamp(progress * 6));
    stage.style.visibility = progress > 0.2 ? "hidden" : "";
    setFlag(statement, "data-solid", progress >= 0.999);
    statementText.style.opacity = String(still ? 1 : clamp((progress - 0.8) * 6));
    reading.update(frame);
    workWindow.update(frame, inWork);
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

  const headerHidden = ({ scroll, height, onFooter, footerProgress }: Frame, progress: number) => {
    if (!ready) return true;
    if (still) return false;
    if (ways.pinned && scroll > ways.box.top - height * 0.25 && scroll < workBox.top - 40) return true;
    return onFooter ? footerProgress > 0.05 && footerProgress < 0.5 : progress > 0.05 && progress < 0.95;
  };

  const headerTone = ({ scroll, onFooter }: Frame): FrameResult["headerTone"] => {
    if (onFooter || scroll < heroBox.height * 0.5) return null;
    return scroll + 34 > workBox.top ? toneAt(scroll + 34) : "paper";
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
      const inWork = scroll > workBox.top - height && scroll < methodBox.top;
      moveContent(frame, progress, inWork);
      setFlag(header, "data-gone", headerHidden(frame, progress));
      aimSkin(frame, state);

      const skinVisible = state.inside ? state.area !== null && state.light > 0 : scroll < heroBox.height - height * 0.4 || onFooter;
      return {
        headerTone: headerTone(frame),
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
