import { clamp, HEAVY, Spring } from "../../domain/motion";
import { placeLayer, type Box } from "../../domain/skin-layer";
import type { SectionTone } from "../../domain/tones";
import { createSkinCanvas } from "../../infrastructure/skin/skin-canvas";
import type { Uniforms } from "../../infrastructure/skin/webgl-program";

/**
 * The engine every page of the site shares. On each frame it reads the scroll (it never moves it) and paints the skin
 * of the sections on screen. The skin belongs to its section and goes up with it; a pinned one waits with its section.
 * A page describes itself with a `PageScene`.
 */

/** A page that just arrived is still being put in its place (its top, a section, where it was left): not a scroll to follow. */
const PLACING_MS = 400;
/** A jump longer than this many screens is not followed all the way. */
const LONGEST_TRAIL = 2.5;
export const NARROW_WIDTH = 820;
const MAX_FRAME_SECONDS = 0.05;
const HAND_REST_MS = 1400;
/** Titles come in once, quickly, as they reach the screen. */
const APPEAR_MS = 450;
const SETTLE = "cubic-bezier(.16, 1, .3, 1)";

export type { Box };

export interface Frame {
  /** Seconds since the page started; 0 with reduced motion, so the skin stays still. */
  seconds: number;
  dt: number;
  scroll: number;
  /** The same, trailing behind: what a pinned section moves with the scroll follows this one. */
  trail: number;
  width: number;
  height: number;
  /** Size in pixels of one shader unit, and half the screen measured in those units. */
  unit: number;
  halfWidth: number;
  halfHeight: number;
  narrow: boolean;
  footer: Box;
}

/** Live skin behind a section. */
export interface SkinLayer {
  box: Box;
  uniforms: Uniforms;
  /** The section is longer than the screen and stays on it. */
  pinned?: boolean;
}

export interface FrameResult {
  skin: SkinLayer[];
  /** Colour behind the menu, `null` to float over the skin. Without it, the one of the section under the menu. */
  header?: SectionTone | null;
  /** Colour beside the scrollbar. Without it, the one of the section in the middle of the screen. */
  track?: SectionTone;
}

export interface PageScene {
  measure(): void;
  frame(frame: Frame): FrameResult;
  /** Where a link to this element should land, when it is not simply the top of it. */
  anchorTop?(target: HTMLElement): number | null;
  dispose?(): void;
}

export interface SceneTools {
  root: HTMLElement;
  /** True when the person asked for less movement: everything is shown in its final state. */
  still: boolean;
  touch: boolean;
  /** Elements marked with `data-part="name"`. */
  parts(name: string): HTMLElement[];
  part(name: string): HTMLElement;
  boxOf(element: HTMLElement): Box;
  signal: AbortSignal;
}

export interface PageDefinition {
  fragment: string;
  /** Touch screens also light the skin under the finger. */
  handOnTouch?: boolean;
  createScene(tools: SceneTools): PageScene;
}

/** Height of the middle of the menu. */
export const MENU_MIDDLE_PX = 34;

export const setFlag = (element: HTMLElement, name: string, on: boolean): void => {
  if (on !== element.hasAttribute(name)) element.toggleAttribute(name, on);
};

/** Position in the page, ignoring any transform the element has. */
export function boxOf(element: HTMLElement): Box {
  let top = 0;
  for (let e: HTMLElement | null = element; e; e = e.offsetParent as HTMLElement | null) top += e.offsetTop;
  return { top, height: element.offsetHeight };
}

class PointerHand {
  private readonly x = new Spring(0);
  private readonly y = new Spring(0);
  private readonly strength = new Spring(0);
  private clientX = 0;
  private clientY = 0;
  private movedAt = -Infinity;

  constructor(
    private readonly enabled: boolean,
    private readonly restStrength: number,
    signal: AbortSignal,
  ) {
    if (!enabled) return;
    const follow = (event: PointerEvent) => {
      this.clientX = event.clientX;
      this.clientY = event.clientY;
      this.movedAt = performance.now();
    };
    window.addEventListener("pointermove", follow, { passive: true, signal });
    window.addEventListener("pointerdown", follow, { passive: true, signal });
  }

  uniforms(now: number, frame: Frame): Uniforms {
    if (!this.enabled || this.movedAt === -Infinity) return { uHand: [0, 0], uHandStrength: 0 };
    this.x.target = (this.clientX - window.innerWidth / 2) / frame.unit;
    this.y.target = (frame.height / 2 - this.clientY) / frame.unit;
    if (this.strength.value < 0.02) {
      this.x.jumpTo(this.x.target);
      this.y.jumpTo(this.y.target);
    }
    this.strength.target = now - this.movedAt < HAND_REST_MS ? 1 : this.restStrength;
    return {
      uHand: [this.x.advance(frame.dt), this.y.advance(frame.dt)],
      uHandStrength: clamp(this.strength.advance(frame.dt)),
    };
  }
}

/** Brings the titles in as they reach the screen. Nothing is hidden before that, and what is already on screen stays still. */
function bringTitlesIn(root: HTMLElement, signal: AbortSignal): void {
  const waiting = new WeakSet<Element>();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) {
          waiting.add(target);
          continue;
        }
        observer.unobserve(target);
        if (waiting.has(target)) target.animate({ opacity: [0, 1], translate: ["0 18px", "0 0"] }, { duration: APPEAR_MS, easing: SETTLE });
      }
    },
    { rootMargin: "0px 0px 24px" },
  );
  root.querySelectorAll("main h2").forEach((title) => observer.observe(title));
  signal.addEventListener("abort", () => observer.disconnect());
}

/** Starts a page and returns how to stop it. */
export function startPageMotion(root: HTMLElement, definition: PageDefinition): () => void {
  const abort = new AbortController();
  const { signal } = abort;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const touch = matchMedia("(hover: none)").matches;

  const parts = (name: string) => [...root.querySelectorAll<HTMLElement>(`[data-part="${name}"]`)];
  const part = (name: string) => {
    const [found] = parts(name);
    if (!found) throw new Error(`The page has no part named "${name}"`);
    return found;
  };

  const header = part("header");
  const footer = part("footer");
  let zones: (Box & { tone: SectionTone })[] = [];
  let footerBox: Box = { top: Infinity, height: 0 };

  const isInside = (y: number) => (box: Box) => y >= box.top && y < box.top + box.height;
  const toneAt = (y: number) => zones.find(isInside(y))?.tone ?? "night";
  const skin = createSkinCanvas(part("skin") as HTMLCanvasElement, definition.fragment);
  const scene = definition.createScene({ root, still, touch, parts, part, boxOf, signal });
  const hand = new PointerHand(!still && (!touch || !!definition.handOnTouch), touch ? 0 : 0.5, signal);

  const measure = () => {
    skin?.fitToWindow();
    // Looked up each time: what waits for the database arrives later.
    const tonedSections = [...root.querySelectorAll<HTMLElement>("section[data-tone], div[data-tone]")];
    zones = tonedSections.map((el) => ({ ...boxOf(el), tone: el.dataset.tone as SectionTone }));
    footerBox = boxOf(footer);
    scene.measure();
  };

  const trail = new Spring(window.scrollY, HEAVY);
  const startedAt = performance.now();
  let previousTime = startedAt;

  const followScroll = (now: number, dt: number, height: number): number => {
    const scroll = window.scrollY;
    trail.target = scroll;
    const behind = scroll - trail.value;
    if (Math.abs(behind) > height * LONGEST_TRAIL) trail.value = scroll - Math.sign(behind) * height * LONGEST_TRAIL;
    if (still || now - startedAt < PLACING_MS) trail.jumpTo(scroll);
    return trail.advance(dt);
  };

  const readFrame = (now: number): Frame => {
    const dt = clamp((now - previousTime) / 1000, 0.001, MAX_FRAME_SECONDS);
    const height = window.innerHeight;
    const unit = Math.min(height, window.innerWidth * 1.15);
    const width = document.documentElement.clientWidth;
    return {
      seconds: still ? 0 : (now - startedAt) / 1000,
      dt,
      scroll: window.scrollY,
      trail: followScroll(now, dt, height),
      width,
      height,
      unit,
      halfWidth: window.innerWidth / unit / 2,
      halfHeight: height / unit / 2,
      narrow: width <= NARROW_WIDTH,
      footer: footerBox,
    };
  };

  /** The menu takes the colour of what passes under it, and none over the skin. */
  const showTones = ({ scroll, height }: Frame, { skin: layers, header: headerTone, track }: FrameResult) => {
    const underMenu = scroll + MENU_MIDDLE_PX;
    const layer = layers.find(({ box }) => isInside(underMenu)(box));
    const tone = headerTone !== undefined ? headerTone : layer ? null : toneAt(underMenu);
    if ((header.dataset.tone ?? null) !== tone) {
      if (tone) header.dataset.tone = tone;
      else delete header.dataset.tone;
    }
    setFlag(header, "data-scrolled", scroll > MENU_MIDDLE_PX && !layer?.pinned);
    document.documentElement.dataset.siteTrack = track ?? toneAt(scroll + height / 2);
  };

  const paintSkin = (now: number, frame: Frame, layers: SkinLayer[]) => {
    const { uHand, uHandStrength } = hand.uniforms(now, frame);
    const [handX, handY] = uHand as number[];
    const painted = layers.flatMap(({ box, uniforms, pinned }) => {
      const place = placeLayer(box, frame.scroll, frame, pinned);
      if (!place) return [];
      const { top, bottom, lift } = place;
      const area = { left: 0, right: window.innerWidth, top, bottom };
      return [{ area, uniforms: { uSeconds: frame.seconds, uLight: 1, uLift: lift, uHand: [handX, handY - lift], uHandStrength, ...uniforms } }];
    });
    skin?.paint(painted, now - previousTime);
  };

  let request = 0;
  const tick = (now: number) => {
    const frame = readFrame(now);
    const result = scene.frame(frame);
    showTones(frame, result);
    paintSkin(now, frame, result.skin);
    previousTime = now;
    request = requestAnimationFrame(tick);
  };

  // Looked up inside the page: Next keeps other pages of the site hidden in the document, with the same ids.
  const sectionOf = (hash: string | null | undefined) =>
    hash && hash.length > 1 ? root.querySelector<HTMLElement>(`[id="${CSS.escape(hash.slice(1))}"]`) : null;

  const goTo = (target: HTMLElement) => {
    window.scrollTo({ top: scene.anchorTop?.(target) ?? boxOf(target).top - (target === footer ? 0 : 60), behavior: "instant" });
  };

  const goToAnchor = (event: MouseEvent) => {
    const link = (event.target as Element).closest?.<HTMLAnchorElement>("a[href^='#']");
    const target = sectionOf(link?.getAttribute("href"));
    if (!target) return;
    event.preventDefault();
    goTo(target);
    trail.jumpTo(window.scrollY);
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
  };

  root.addEventListener("click", goToAnchor, { signal });
  window.addEventListener("resize", measure, { signal });
  const resizes = new ResizeObserver(measure);
  resizes.observe(root);
  document.fonts.ready.then(() => signal.aborted || measure());

  measure();
  // The browser already jumped to the section of the address, but it leaves no room for the menu.
  const arrival = sectionOf(window.location.hash);
  if (arrival) goTo(arrival);
  if (!still) bringTitlesIn(root, signal);
  request = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(request);
    resizes.disconnect();
    abort.abort();
    scene.dispose?.();
    skin?.dispose();
    delete document.documentElement.dataset.siteTrack;
  };
}
