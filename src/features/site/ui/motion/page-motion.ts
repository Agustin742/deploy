import { clamp, HEAVY, progressAlong, smooth, Spring } from "../../domain/motion";
import type { SectionTone } from "../../domain/tones";
import { createSkinCanvas, type PaintArea } from "../../infrastructure/skin/skin-canvas";
import type { Uniforms } from "../../infrastructure/skin/webgl-program";

/**
 * The engine every page of the site shares. On each frame it reads the scroll (it never moves it), lets the page
 * place its own pieces, and paints the skin. A page describes itself with a `PageScene`.
 */

/** A page that just arrived is still being put in its place (its top, a section, where it was left): not a scroll to follow. */
const PLACING_MS = 400;
export const NARROW_WIDTH = 820;
const MAX_FRAME_SECONDS = 0.05;
/** A jump longer than this many screens is not followed all the way. */
const LONGEST_TRAIL = 2.5;
const HAND_REST_MS = 1400;
/** A link inside the page does not travel through every scene on the way: the page fades, moves and comes back. */
const FADE_OUT_MS = 280;
const FADE_IN_MS = 650;
const SETTLE = "cubic-bezier(.16, 1, .3, 1)";

export interface Box {
  top: number;
  height: number;
}

export interface Frame {
  /** Seconds since the page started; 0 with reduced motion, so the skin stays still. */
  seconds: number;
  dt: number;
  /** Where the page is. */
  scroll: number;
  /** The same, trailing behind: what moves with the scroll follows this one. */
  trail: number;
  width: number;
  height: number;
  /** Size in pixels of one shader unit, and half the screen measured in those units. */
  unit: number;
  halfWidth: number;
  halfHeight: number;
  narrow: boolean;
  onFooter: boolean;
  footerProgress: number;
}

export interface FrameResult {
  /** Colour behind the menu; `null` when the menu floats over the skin. */
  headerTone: SectionTone | null;
  /** Colour beside the scrollbar. */
  trackTone: SectionTone;
  /** What to paint, or `null` when the skin is out of sight. */
  skin: { uniforms: Uniforms; area?: PaintArea } | null;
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
  /** Colour of the section at a height of the page, from its `data-tone`. */
  toneAt(y: number): SectionTone;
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
  const footerContent = part("footer-content");
  let zones: (Box & { tone: SectionTone })[] = [];
  let footerBox: Box = { top: Infinity, height: 0 };

  const toneAt = (y: number) => zones.find((z) => y > z.top && y < z.top + z.height)?.tone ?? "night";
  const skin = createSkinCanvas(part("skin") as HTMLCanvasElement, definition.fragment);
  const scene = definition.createScene({ root, still, touch, parts, part, boxOf, toneAt, signal });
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

  const readFrame = (now: number): Frame => {
    const dt = clamp((now - previousTime) / 1000, 0.001, MAX_FRAME_SECONDS);
    const height = window.innerHeight;
    const scroll = window.scrollY;
    trail.target = scroll;
    const behind = scroll - trail.value;
    if (Math.abs(behind) > height * LONGEST_TRAIL) trail.value = scroll - Math.sign(behind) * height * LONGEST_TRAIL;
    if (still || now - startedAt < PLACING_MS) trail.jumpTo(scroll);
    const position = trail.advance(dt);
    const unit = Math.min(height, window.innerWidth * 1.15);
    const width = document.documentElement.clientWidth;
    return {
      seconds: still ? 0 : (now - startedAt) / 1000,
      dt,
      scroll,
      trail: position,
      width,
      height,
      unit,
      halfWidth: window.innerWidth / unit / 2,
      halfHeight: height / unit / 2,
      narrow: width <= NARROW_WIDTH,
      onFooter: scroll > footerBox.top - height,
      footerProgress: still ? 1 : progressAlong(position, footerBox.top - height * 0.75, height * 0.85),
    };
  };

  const showHeader = (tone: SectionTone | null) => {
    if ((header.dataset.tone ?? null) === tone) return;
    if (tone) header.dataset.tone = tone;
    else delete header.dataset.tone;
  };

  const showFooter = ({ footerProgress }: Frame) => {
    footerContent.style.visibility = footerProgress < 0.4 ? "hidden" : "";
    footerContent.style.opacity = String(clamp((footerProgress - 0.4) * 2.5));
  };

  let request = 0;
  const tick = (now: number) => {
    const frame = readFrame(now);
    const result = scene.frame(frame);
    // The last section still passes under the menu while the skin of the footer lights up below it.
    const menuY = frame.scroll + MENU_MIDDLE_PX;
    const beforeFooter = frame.onFooter && menuY < footerBox.top;
    showHeader(result.headerTone ?? (beforeFooter ? toneAt(menuY) : null));
    showFooter(frame);
    document.documentElement.dataset.siteTrack = result.trackTone;

    if (result.skin) {
      const footerLight = frame.onFooter ? smooth(frame.footerProgress) : 1;
      const handUniforms = hand.uniforms(now, frame);
      const shared: Uniforms = {
        uSeconds: frame.seconds,
        uLight: footerLight,
        ...handUniforms,
        uHandStrength: (handUniforms.uHandStrength as number) * footerLight,
      };
      skin?.paint({ ...shared, ...result.skin.uniforms }, now - previousTime, result.skin.area);
    } else skin?.clear();

    previousTime = now;
    request = requestAnimationFrame(tick);
  };

  // Looked up inside the page: Next keeps other pages of the site hidden in the document, with the same ids.
  const sectionOf = (hash: string | null | undefined) =>
    hash && hash.length > 1 ? root.querySelector<HTMLElement>(`[id="${CSS.escape(hash.slice(1))}"]`) : null;

  const goTo = (target: HTMLElement, behavior: ScrollBehavior) => {
    const ownTop = target === footer ? document.documentElement.scrollHeight : boxOf(target).top - 60;
    window.scrollTo({ top: scene.anchorTop?.(target) ?? ownTop, behavior });
  };

  let jumping = false;
  /** Fades the page out, lands on the target with its scenes already in place, and brings the page back. */
  const fadeTo = async (target: HTMLElement) => {
    jumping = true;
    const content = root.querySelector<HTMLElement>("main");
    const fading = [content, footer, parts("skin")[0]].filter((element): element is HTMLElement => !!element);
    const leaving = fading.map(
      (element) =>
        element.animate({ opacity: [1, 0] }, { duration: FADE_OUT_MS, easing: "cubic-bezier(.4, 0, 1, 1)", fill: "forwards" })
          .finished,
    );
    await Promise.all(leaving).catch(() => undefined);
    if (signal.aborted) return;
    goTo(target, "instant");
    trail.jumpTo(window.scrollY);
    await new Promise(requestAnimationFrame);
    for (const element of fading) {
      element.getAnimations().forEach((animation) => animation.cancel());
      element.animate(
        { opacity: [0, 1], transform: element === content ? ["translateY(28px)", "none"] : ["none", "none"] },
        { duration: FADE_IN_MS, easing: SETTLE },
      );
    }
    jumping = false;
  };

  const scrollToAnchor = (event: MouseEvent) => {
    const link = (event.target as Element).closest?.<HTMLAnchorElement>("a[href^='#']");
    const target = sectionOf(link?.getAttribute("href"));
    if (!target) return;
    event.preventDefault();
    if (still) goTo(target, "instant");
    else if (!jumping) void fadeTo(target);
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
  };

  root.addEventListener("click", scrollToAnchor, { signal });
  window.addEventListener("resize", measure, { signal });
  const resizes = new ResizeObserver(measure);
  resizes.observe(root);
  document.fonts.ready.then(() => signal.aborted || measure());

  measure();
  // The browser already jumped to the section of the address, but the page has just grown with its scenes.
  const arrival = sectionOf(window.location.hash);
  if (arrival) goTo(arrival, "instant");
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
