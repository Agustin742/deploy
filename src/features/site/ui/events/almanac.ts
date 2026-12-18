import { clamp, Spring } from "../../domain/motion";
import { LEAF_MOTIONS, type LeafKind } from "../../domain/paper/leaf-kinds";
import { gridMesh, SHEET_HEIGHT, type Room, type SheetMesh } from "../../domain/paper/sheet";
import { COMING_UP_SECONDS, depthComingUp, frogHiding, frogPose, isSwallowed } from "../../domain/paper/swallow";
import { liftCorner, progressOfPeel, RESTING_MESH } from "../../domain/paper/tear";
import { PAPER_BACKS, printBinding, printLeaf } from "../../infrastructure/paper/leaf-print";
import { createPaperRenderer, type PaperView, type SheetLook } from "../../infrastructure/paper/paper-renderer";
import { setFlag, type SceneTools } from "../motion/page-motion";

const FLAT = gridMesh(1, 1);
const FROG_MESH = gridMesh(1, 1);
const FROG_URL = "/site/frog.webp";
/** Still picture of the skin the rest of the site paints live. */
const SKIN_URL = "/site/skin-leaf.webp";
const BOARD_COLOR = [0.2, 0.21, 0.29] as const;
/** Place of the mouth in the drawing of the frog, from its top left corner. */
const MOUTH = [0.607, 0.53] as const;

/** Leaves seen under the one on top, and strips of the torn ones seen above it. */
const STACK = 4;
const STRIPS = 3;
const CORNER_AT_REST = 0.13;
const CORNER_POINTED = 0.34;
const CORNER_PEEK = 0.5;
/** Pulling this far, in sheets, is enough to take the leaf off. */
const ENOUGH_PULL = 0.3;
const CLICK_PX = 6;
/** Part of the movement in which the corner goes down, for the leaves that do not start by peeling. */
const FLATTEN = 0.07;
const COMING_BACK_FASTER = 1.4;

const CORNER_FEEL = { stiffness: 120, damping: 15, mass: 1 };
/** Swings a few times before it stops. */
const SWAY_FEEL = { stiffness: 42, damping: 2.6, mass: 1 };

/** Progress of the movement itself, once the corner is down. */
const ownProgress = (progress: number) => clamp((progress - FLATTEN) / (1 - FLATTEN));

interface Leaf {
  kind: LeafKind;
  source: HTMLElement;
  /** 0 in the calendar, 1 gone. */
  progress: number;
  leaving: boolean;
  /** The frog had already swallowed it, so it comes up from below. */
  comingUp: boolean;
  print: WebGLTexture | null;
  asked: boolean;
}

export interface Almanac {
  measure(): void;
  /** Leaves this one on top: the ones before it go, the others come back. */
  show(index: number): void;
  update(dt: number): void;
  dispose(): void;
}

const loadImage = async (url: string): Promise<HTMLImageElement | null> => {
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    return image;
  } catch {
    return null;
  }
};

/** The calendar on the wall. `onTear` is called when someone takes the top leaf off. `null` when it cannot be painted. */
export function createAlmanac({ part, signal }: SceneTools, sources: HTMLElement[], onTear: () => void): Almanac | null {
  const renderer = createPaperRenderer(part("almanac") as HTMLCanvasElement);
  if (!renderer) return null;

  const stage = part("events-stage");
  const grip = part("leaf");
  const frog = part("frog");
  const tongue = part("tongue");
  const tongueTip = part("tongue-tip");
  const leaves = sources.map(
    (source): Leaf => ({ kind: source.dataset.kind as LeafKind, source, progress: 0, leaving: false, comingUp: false, print: null, asked: false }),
  );
  const positions = new Map<SheetMesh, Float32Array>();
  const corner = new Spring(CORNER_AT_REST, CORNER_FEEL);
  const sway = new Spring(0, SWAY_FEEL);
  const binding = printBinding();
  const bindingPrint = binding && renderer.print(binding);

  let frogPrint: WebGLTexture | null = null;
  void loadImage(FROG_URL).then((drawing) => {
    if (drawing && !signal.aborted) frogPrint = renderer.print(drawing);
  });

  let view: PaperView = { width: 1, height: 1, centerX: 0, centerY: 0, sheetWidth: 1 };
  let room: Room = { left: -1, right: 1, top: 1, bottom: -1, mouth: [0, 0] };
  /** Place of the frog, in the measures of the sheet. */
  let frogBox = { left: 0, bottom: 0, width: 1, height: 1 };
  let current = 0;
  let stale = true;
  let pointed = false;
  let grabbed: { x: number; y: number } | null = null;
  let pull = 0;
  let untilPeek = 1.6;

  // ---- What is printed on each leaf

  /** The canvas does not know the variables of the page: it needs the fonts as the browser resolved them. */
  const fontOf = (name: string) => getComputedStyle(part(name)).fontFamily;

  const print = async (leaf: Leaf) => {
    leaf.asked = true;
    const { day = "", month = "", weekday = "", image } = leaf.source.dataset;
    const fonts = { sans: fontOf("events-stage"), serif: fontOf("events-title") };
    const [picture, skin] = await Promise.all([
      image ? loadImage(image) : null,
      leaf.kind === "frog" ? loadImage(SKIN_URL) : null,
      document.fonts.load(`500 80px ${fonts.sans}`),
      document.fonts.load(`400 80px ${fonts.serif}`),
    ]);
    if (signal.aborted || !leaf.asked || leaf.print) return;
    const canvas = printLeaf(leaf.kind, { day, month, weekday, image: picture, skin }, fonts);
    leaf.print = canvas && renderer.print(canvas);
    stale = true;
  };

  const isMoving = ({ progress }: Leaf) => progress > 0 && progress < 1;

  /** Only the leaves close to the one on top keep their print, because each one takes several megabytes. */
  const keepPrintsNearby = () => {
    leaves.forEach((leaf, i) => {
      const needed = (i >= current - 1 && i <= current + 2) || isMoving(leaf);
      if (needed && !leaf.asked) void print(leaf);
      if (needed || !leaf.asked) return;
      if (leaf.print) renderer.forget(leaf.print);
      leaf.print = null;
      leaf.asked = false;
    });
  };

  // ---- Taking a leaf with the hand

  const release = () => {
    grabbed = null;
    pull = 0;
    setFlag(grip, "data-grabbed", false);
  };
  const point = (on: boolean) => () => {
    pointed = on;
  };
  const grab = (event: PointerEvent) => {
    if (event.button !== 0 || current >= leaves.length) return;
    grabbed = { x: event.clientX, y: event.clientY };
    grip.setPointerCapture(event.pointerId);
    setFlag(grip, "data-grabbed", true);
  };
  const drag = (event: PointerEvent) => {
    if (grabbed) pull = Math.hypot(event.clientX - grabbed.x, event.clientY - grabbed.y) / view.sheetWidth;
  };
  const letGo = () => {
    if (!grabbed) return;
    const clicked = pull * view.sheetWidth < CLICK_PX;
    const takesIt = clicked || pull > ENOUGH_PULL;
    grabbed = null;
    if (takesIt) onTear();
    release();
  };
  grip.addEventListener("pointerenter", point(true), { signal });
  grip.addEventListener("pointerleave", point(false), { signal });
  grip.addEventListener("pointerdown", grab, { signal });
  grip.addEventListener("pointermove", drag, { signal });
  grip.addEventListener("pointerup", letGo, { signal });
  grip.addEventListener("pointercancel", release, { signal });

  // ---- Movement

  const send = (leaf: Leaf, leaving: boolean) => {
    if (leaf.leaving === leaving) return;
    leaf.leaving = leaving;
    if (!leaving && leaf.kind === "frog" && isSwallowed(ownProgress(leaf.progress))) leaf.comingUp = true;
    if (leaving && leaf.progress === 0 && leaf.kind === "classic") leaf.progress = progressOfPeel(corner.value);
    sway.velocity += leaving ? 0.32 : -0.2;
  };

  const advanceLeaves = (dt: number) => {
    leaves.forEach((leaf, i) => {
      const step = dt / (leaf.comingUp ? COMING_UP_SECONDS * COMING_BACK_FASTER : LEAF_MOTIONS[leaf.kind].seconds);
      if (leaf.leaving) leaf.progress = clamp(leaf.progress + step);
      // The ones under a leaf that comes back wait, and take their place once it covers them.
      else if (i === current || leaf.progress < 1) leaf.progress = clamp(leaf.progress - step * COMING_BACK_FASTER);
    });
    for (const leaf of leaves) if (!isMoving(leaf) && (leaf.progress === 0) !== leaf.leaving) leaf.comingUp = false;
    if (leaves[current]?.progress === 0) for (const leaf of leaves.slice(current)) leaf.progress = 0;
  };

  const cornerTarget = () => {
    if (grabbed) return CORNER_AT_REST + Math.min(1.1, pull * 1.2);
    if (pointed) return CORNER_POINTED;
    const peeking = untilPeek < 0 && untilPeek > -0.45;
    return peeking ? CORNER_PEEK : CORNER_AT_REST;
  };

  /** Moves everything forward. True while something has not stopped. */
  const advance = (dt: number): boolean => {
    advanceLeaves(dt);
    untilPeek -= dt;
    corner.target = cornerTarget();
    corner.advance(dt);
    sway.target = grabbed ? -Math.min(0.05, pull * 0.06) : 0;
    sway.advance(dt);
    const swinging = [corner, sway].some(({ value, target, velocity }) => Math.abs(value - target) > 0.0004 || Math.abs(velocity) > 0.002);
    return swinging || leaves.some(isMoving);
  };

  // ---- Painting

  const positionsOf = (mesh: SheetMesh) => {
    const known = positions.get(mesh);
    if (known) return known;
    const made = new Float32Array((mesh.flat.length / 2) * 3);
    positions.set(mesh, made);
    return made;
  };

  const paintFlat = (look: SheetLook, z: number, shift = 0, widen = 1) => {
    const out = positionsOf(FLAT);
    for (let i = 0, o = 0; o < out.length; i += 2, o += 3) {
      out[o] = FLAT.flat[i] * widen;
      out[o + 1] = FLAT.flat[i + 1] + shift;
      out[o + 2] = z;
    }
    renderer.sheet(FLAT, out, { ...look, sway: sway.value });
  };

  const paintResting = (lift: number, look: SheetLook, below = 0) => {
    const out = positionsOf(RESTING_MESH);
    liftCorner(lift, out);
    if (below) for (let o = 1; o < out.length; o += 3) out[o] -= below;
    renderer.sheet(RESTING_MESH, out, { ...look, sway: sway.value });
  };

  const paintMoving = ({ kind, print: leafPrint, progress, comingUp }: Leaf) => {
    const look: SheetLook = { print: leafPrint, back: PAPER_BACKS[kind], torn: "sheet" };
    if (comingUp) {
      paintResting(corner.value, look, depthComingUp(progress, room));
      return;
    }
    const peels = kind === "classic";
    if (!peels && progress < FLATTEN) {
      paintResting(corner.value * (1 - progress / FLATTEN), look);
      return;
    }
    const { mesh, place } = LEAF_MOTIONS[kind];
    const own = peels ? progress : ownProgress(progress);
    const out = positionsOf(mesh);
    place(own, room, out);
    // The frog is in front of its leaf: a shadow would fall on its face.
    renderer.sheet(mesh, out, { ...look, shadow: kind === "frog" ? 0 : clamp(own / 0.12) });
  };

  const paintStack = () => {
    paintFlat({ print: null, back: BOARD_COLOR, shadow: 1 }, -0.03, -0.012);
    const top = leaves.findIndex(({ progress }) => progress === 0);
    if (top < 0) return;
    const under = leaves.slice(top + 1, top + 1 + STACK);
    under.forEach((_, i) => {
      const level = under.length - i;
      paintFlat({ print: null, back: PAPER_BACKS[under[level - 1].kind] }, -0.004 * level, -0.0065 * level);
    });
    if (under[0]) paintFlat({ print: under[0].print, back: PAPER_BACKS[under[0].kind] }, -0.001);
    paintResting(corner.value, { print: leaves[top].print, back: PAPER_BACKS[leaves[top].kind], shadow: 1 });
  };

  const paintStrips = () => {
    const torn = leaves.filter(({ progress }) => progress > 0).slice(-STRIPS);
    torn.forEach(({ print: strip, kind }, i) => {
      paintFlat({ print: strip, back: PAPER_BACKS[kind], torn: "stub" }, 0.004 + i * 0.001, (i - torn.length + 1) * 0.005);
    });
  };

  const placeTongue = (tip: readonly [number, number] | null) => {
    stage.toggleAttribute("data-tongue", !!tip);
    if (!tip) return;
    const onScreen = ([x, y]: readonly [number, number]) => [view.centerX + x * view.sheetWidth, view.centerY - y * view.sheetWidth];
    const [fromX, fromY] = onScreen(room.mouth);
    const [toX, toY] = onScreen(tip);
    const bendX = (fromX + toX) / 2 - (toY - fromY) * 0.12;
    tongue.setAttribute("d", `M${fromX} ${fromY}Q${bendX} ${(fromY + toY) / 2} ${toX} ${toY}`);
    tongue.setAttribute("stroke-width", String(view.sheetWidth * 0.055));
    tongueTip.setAttribute("cx", String(toX));
    tongueTip.setAttribute("cy", String(toY));
    tongueTip.setAttribute("r", String(view.sheetWidth * 0.052));
  };

  /** Painted between the calendar and the sheet: in front of one, and the other goes into its mouth. */
  const paintFrog = () => {
    const { progress, comingUp } = leaves[leaves.length - 1];
    const { rise, tongue: tip, gulp } = comingUp ? frogHiding(progress) : frogPose(ownProgress(progress), room);
    const chewing = Math.sin(gulp * Math.PI * 4) * (1 - gulp);
    placeTongue(tip);
    if (rise === 0 || !frogPrint) return;
    const { left, bottom, width, height } = frogBox;
    const out = positionsOf(FROG_MESH);
    for (let i = 0, o = 0; o < out.length; i += 2, o += 3) {
      const fromBottom = FROG_MESH.flat[i + 1] / SHEET_HEIGHT + 0.5;
      out[o] = left + width * (0.5 + FROG_MESH.flat[i] * (1 + chewing * 0.045));
      out[o + 1] = bottom - (1 - rise) * height * 1.04 + height * fromBottom * (1 - chewing * 0.06);
      out[o + 2] = 0.05;
    }
    renderer.sheet(FROG_MESH, out, { print: frogPrint, back: BOARD_COLOR, shadow: 1 });
  };

  const paint = () => {
    renderer.begin(view);
    paintStack();
    paintStrips();
    paintFlat({ print: bindingPrint, back: BOARD_COLOR }, 0.012, 0.156, 1.06);
    paintFrog();
    [...leaves].reverse().filter(isMoving).forEach(paintMoving);
  };

  return {
    measure() {
      const sheetWidth = grip.offsetWidth;
      const { clientWidth: width, clientHeight: height } = stage;
      const centerX = grip.offsetLeft + sheetWidth / 2;
      const centerY = grip.offsetTop + grip.offsetHeight / 2;
      view = { width, height, centerX, centerY, sheetWidth };
      const across = (x: number) => (x - centerX) / sheetWidth;
      const up = (y: number) => (centerY - y) / sheetWidth;
      const mouthX = frog.offsetLeft + frog.offsetWidth * MOUTH[0];
      const mouthY = frog.offsetTop + frog.offsetHeight * MOUTH[1];
      room = { left: across(0), right: across(width), top: up(0), bottom: up(height), mouth: [across(mouthX), up(mouthY)] };
      frogBox = {
        left: across(frog.offsetLeft),
        bottom: up(frog.offsetTop + frog.offsetHeight),
        width: frog.offsetWidth / sheetWidth,
        height: frog.offsetHeight / sheetWidth,
      };
      stale = true;
    },
    show(index) {
      const from = current;
      current = index;
      leaves.forEach((leaf, i) => {
        // Jumping far, only the leaf on top goes; the ones between are just not there any more.
        if (i > from && i < index) Object.assign(leaf, { leaving: true, progress: 1 });
        else send(leaf, i < index);
      });
      // The others wait until nothing moves: printing one takes longer than a frame.
      const top = leaves[index];
      if (top && !top.asked) void print(top);
      stale = true;
    },
    update(dt) {
      const moving = advance(dt);
      const settled = stale && !moving;
      if (moving || stale) paint();
      stale = moving;
      if (settled) keepPrintsNearby();
    },
    dispose: () => renderer.dispose(),
  };
}
