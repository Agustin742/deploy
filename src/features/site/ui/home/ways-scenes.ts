import { clamp, mix, progressAlong, smooth } from "../../domain/motion";
import { openingStart, PICTURE_GROWTH_PX, ScenePicker, sceneRest, SceneSequence, type SceneStretch } from "../../domain/scene-picker";
import type { PaintArea } from "../../infrastructure/skin/skin-canvas";
import { setFlag, type Box, type Frame, type SceneTools } from "../motion/page-motion";

/** Extra scroll of the first scene on mouse screens; it has to match `--first` in the style sheet. */
const FIRST_EXTRA_PX = 120;
const FIRST_EXTRA_TOUCH = 0.15;
const CHANGE_SECONDS = 1.3;

export interface WaysState {
  inside: boolean;
  /** 0 small picture, 1 fills the screen. */
  opened: number;
  /** Scene whose text is on, or -1 while only the picture shows. */
  scene: number;
  /** True once the last scene was reached. */
  atLast: boolean;
  /** How far the section already left through the top, in screens. */
  leaving: number;
  /** Light of the skin: it dims while one scene gives way to another, and as the last one leaves. */
  light: number;
  /** Part of the screen where the skin can be seen. */
  area: PaintArea | null;
}

const OUTSIDE: WaysState = { inside: false, opened: 0, scene: -1, atLast: false, leaving: 0, light: 1, area: null };

/** The four needs: the screen stays, and everything on it changes with the scroll. */
export function createWaysScenes({ part, parts, boxOf, still, touch, signal }: SceneTools) {
  const section = part("ways");
  const picture = part("ways-picture");
  const scenes = parts("way");
  // Without the pinned layout (reduced motion, old browsers) the scenes are plain text, one under the other.
  const pinned = !still && getComputedStyle(part("ways-stage")).position === "sticky";
  const picker = new ScenePicker(scenes.length);
  const sequence = new SceneSequence();
  let box: Box = { top: 0, height: 1 };
  let nextTop = 0;
  let stretch: SceneStretch = { step: 1, firstExtra: 0, screenHeight: 1 };
  let immediateUntil = 0;
  let fingerDown = false;

  const scrollOf = (index: number) => box.top + sceneRest(stretch, index, scenes.length);
  const isOn = (index: number) => scenes[index].hasAttribute("data-on");

  const showFocused = (index: number) => (event: FocusEvent) => {
    if (!pinned || isOn(index) || !(event.target as HTMLElement).matches(":focus-visible")) return;
    immediateUntil = performance.now() + 400;
    window.scrollTo({ top: scrollOf(index), behavior: "instant" });
  };

  /** The title and the thought also open the page; the visible link is the one for keyboards and screen readers. */
  const openPage = (index: number) => (event: MouseEvent) => {
    const target = event.target as HTMLElement;
    if (target.closest("a") || !target.closest("[data-opens-page]")) return;
    if (!pinned || isOn(index)) scenes[index].querySelector("a")?.click();
  };

  const followFinger = (event: TouchEvent) => {
    fingerDown = event.touches.length > 0;
  };
  for (const type of ["touchstart", "touchend", "touchcancel"] as const) {
    window.addEventListener(type, followFinger, { passive: true, signal });
  }

  /** Between gestures only: it never moves the page while the person is scrolling. */
  const settle = () => {
    const rest = fingerDown || performance.now() < immediateUntil ? null : picker.restingPlace(stretch);
    if (rest === null) return;
    window.scrollTo({ top: box.top + rest, behavior: "instant" });
    picker.settleAt(window.scrollY - box.top);
  };

  scenes.forEach((scene, i) => {
    scene.addEventListener("focusin", showFocused(i), { signal });
    scene.addEventListener("click", openPage(i), { signal });
  });

  const pictureInset = ({ width, height }: Frame, opened: number) => ({
    x: (1 - opened) * width * (width < 820 ? 0.3 : 0.39),
    y: (1 - opened) * height * 0.24,
  });

  const visibleArea = (frame: Frame, inset: { x: number; y: number }, leaving: number): PaintArea | null => {
    const { scroll, width, height } = frame;
    const bottomGap = box.top + box.height - height - scroll;
    const stageTop = box.top > scroll ? box.top - scroll : Math.min(0, bottomGap);
    const pictureBottom = Math.min(stageTop + height - inset.y, nextTop - scroll);
    const margin = height * 0.15;
    const area = {
      left: Math.max(0, inset.x - 4),
      top: Math.max(0, stageTop + inset.y - margin),
      right: Math.min(window.innerWidth, width - inset.x + 4),
      bottom: leaving ? height : Math.min(height, pictureBottom + margin),
    };
    return area.right - area.left > 12 && area.bottom > area.top ? area : null;
  };

  return {
    pinned,
    measure(screenHeight: number, next: HTMLElement) {
      box = boxOf(section);
      nextTop = boxOf(next).top;
      const firstExtra = touch ? screenHeight * FIRST_EXTRA_TOUCH : FIRST_EXTRA_PX;
      stretch = { step: (box.height - screenHeight - firstExtra) / scenes.length, firstExtra, screenHeight };
    },
    get box() {
      return box;
    },
    /** Where a link to one of the scenes should land. */
    anchorTop(target: HTMLElement): number | null {
      const index = scenes.indexOf(target);
      if (index < 0) return null;
      if (!pinned) return boxOf(scenes[index]).top;
      immediateUntil = performance.now() + 1600;
      return scrollOf(index);
    },
    update(frame: Frame): WaysState {
      const { scroll, trail, height, dt } = frame;
      const inside = pinned && scroll > box.top - height && scroll < box.top + box.height;
      const picked = picker.pick(scroll - box.top, dt, stretch);
      const immediate = !inside || performance.now() < immediateUntil;
      const shown = sequence.advance(picked, dt, { immediate, firstSceneVisible: isOn(0) });
      if (!inside) {
        if (pinned) scenes.forEach((scene) => setFlag(scene, "data-on", false));
        return OUTSIDE;
      }

      settle();

      const opened = smooth(progressAlong(trail - box.top, openingStart(height), PICTURE_GROWTH_PX));
      const inset = pictureInset(frame, opened);
      picture.style.inset = `${inset.y}px ${inset.x}px`;
      const scene = opened < 0.85 ? -1 : shown - 1;
      scenes.forEach((element, i) => setFlag(element, "data-on", i === scene));

      const leaving = Math.max(0, scroll - (box.top + box.height - height)) / height;
      const sinceChange = sequence.sinceChange;
      const dim = sinceChange < CHANGE_SECONDS ? 1 - 0.6 * Math.sin((Math.PI * sinceChange) / CHANGE_SECONDS) : 1;
      return {
        inside,
        opened,
        scene,
        atLast: shown >= scenes.length,
        leaving,
        light: mix(1, 0, clamp(leaving / 0.42)) * dim,
        area: visibleArea(frame, inset, leaving),
      };
    },
  };
}
