import { clamp, mix, progressAlong, smooth, Spring } from "../../domain/motion";
import { setFlag, type Box, type Frame, type SceneTools } from "../motion/page-motion";
import type { Pointer } from "./pointer";

const FOLLOW = { stiffness: 120, damping: 17, mass: 0.8 };
const LEAVE_LIST = { stiffness: 90, damping: 17, mass: 0.8 };
const SLIDE = { stiffness: 90, damping: 20, mass: 0.8 };
const EDGE = 34;
const HOVER_DELAY_MS = 110;
const REAL_MOVE_PX = 3;
/** Scrolling this far with a row open closes it. */
const SCROLL_TO_CLOSE_PX = 60;
/** Size of the skin pictures behind the window; it has to match the style sheet. */
const PICTURE = { width: 1000, height: 750 };

/**
 * A window over a picture that stays still behind it. It rests beside the list of services and goes with the pointer
 * when a row is hovered.
 */
export function createWorkWindow({ part, parts, boxOf, still, touch, signal }: SceneTools, pointer: Pointer) {
  const pane = part("work-window");
  const pictures = [...pane.children] as HTMLElement[];
  const list = part("work-list");
  const rows = parts("work-row");
  const x = new Spring(0, FOLLOW);
  const y = new Spring(0, FOLLOW);
  /** 0 resting beside the list, 1 with the pointer. */
  const away = new Spring(0, LEAVE_LIST);
  /** Left limit while it follows the pointer: the end of the name of the row. */
  const limit = new Spring(0, SLIDE);

  let listBox: Box = { top: 0, height: 0 };
  let rowBoxes: Box[] = [];
  let nameEnds: number[] = [];
  let openRow = -1;
  let aimedRow = -1;
  let openedAtScroll = 0;
  let lastX = -1;
  let lastY = -1;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const open = (row: number) => {
    if (row === openRow) return;
    if (row >= 0 && openRow < 0 && away.value < 0.3) {
      x.jumpTo(pointer.x);
      y.jumpTo(pointer.y);
    }
    openRow = row;
    openedAtScroll = window.scrollY;
    away.target = row >= 0 ? 1 : 0;
    pictures.forEach((picture, i) => setFlag(picture, "data-on", i === Math.max(0, row)));
    rows.forEach((element, i) => setFlag(element, "data-on", i === row));
    setFlag(list, "data-choosing", row >= 0);
  };

  const aim = (event: PointerEvent) => {
    if (Math.hypot(event.clientX - lastX, event.clientY - lastY) < REAL_MOVE_PX) return;
    lastX = event.clientX;
    lastY = event.clientY;
    const row = rows.findIndex((element) => element.contains(event.target as Node));
    if (row === aimedRow) return;
    clearTimeout(timer);
    aimedRow = row;
    if (row < 0) open(-1);
    else timer = setTimeout(() => open(row), HOVER_DELAY_MS);
  };

  /** Scrolling never opens a row: it only closes the open one. */
  const closeOnScroll = () => {
    clearTimeout(timer);
    aimedRow = openRow;
    if (openRow < 0 || Math.abs(window.scrollY - openedAtScroll) <= SCROLL_TO_CLOSE_PX) return;
    open(-1);
    aimedRow = -1;
  };

  const leave = () => {
    clearTimeout(timer);
    aimedRow = -1;
    open(-1);
  };

  if (!touch) {
    window.addEventListener("pointermove", aim, { passive: true, signal });
    window.addEventListener("scroll", closeOnScroll, { passive: true, signal });
    document.documentElement.addEventListener("pointerleave", leave, { signal });
  }
  signal.addEventListener("abort", leave);

  const followPointer = ({ dt }: Frame) => {
    x.target = pointer.x;
    y.target = pointer.y;
    if (openRow >= 0) limit.target = nameEnds[openRow] + EDGE + 30;
    if (away.value < 0.02) limit.jumpTo(limit.target);
    for (const spring of [x, y, away, limit]) spring.advance(dt);
  };

  const place = ({ width, height, scroll }: Frame) => {
    const room = width - 2 * EDGE - Math.max(...nameEnds);
    const restWidth = Math.min(width * 0.31, height * 0.62, room);
    const restHeight = Math.min(restWidth * 1.25, height * 0.66);
    const followWidth = Math.min(width * 0.36, 640, width - limit.value - 14);
    const opened = still ? 1 : smooth(progressAlong(scroll, listBox.top - height * 0.95, height * 0.6));
    const paneWidth = mix(restWidth, followWidth, away.value);
    const paneHeight = mix(restHeight * (0.3 + 0.7 * opened), followWidth / 1.5, away.value);
    const followX = clamp(x.value + 40 + followWidth / 2, limit.value + followWidth / 2, width - followWidth / 2 - 14);
    const centreX = mix(width - EDGE - restWidth / 2, followX, away.value);
    const centreY = mix(listBox.top - scroll + listBox.height / 2, y.value, away.value);
    return {
      left: centreX - paneWidth / 2,
      top: centreY - paneHeight / 2,
      width: paneWidth,
      height: paneHeight,
      tilt: clamp(x.velocity * 0.006, -9, 9) * clamp(away.value),
    };
  };

  const showPane = (frame: Frame) => {
    const { left, top, width, height, tilt } = place(frame);
    pane.style.width = `${width.toFixed(1)}px`;
    pane.style.height = `${height.toFixed(1)}px`;
    pane.style.transform = `translate(${left}px, ${top}px) rotate(${tilt}deg)`;
    pane.style.visibility = top < frame.height && top + height > 0 ? "visible" : "hidden";
    const pictureX = -clamp(left / frame.width) * (PICTURE.width - width);
    const pictureY = -clamp(top / frame.height) * (PICTURE.height - height);
    for (const picture of pictures.slice(0, 2)) picture.style.transform = `translate(${pictureX}px, ${pictureY}px)`;
  };

  return {
    measure() {
      listBox = boxOf(list);
      rowBoxes = rows.map(boxOf);
      nameEnds = rows.map((row) => {
        const name = row.querySelector<HTMLElement>("h3")!;
        return name.offsetLeft + name.offsetWidth;
      });
    },
    update(frame: Frame, onScreen: boolean) {
      if (!touch) followPointer(frame);
      if (onScreen && !frame.narrow) showPane(frame);
      else if (pane.style.visibility !== "hidden") pane.style.visibility = "hidden";
      if (!frame.narrow) return;
      rows.forEach((row, i) => {
        const progress = progressAlong(frame.trail, rowBoxes[i].top - frame.height * 0.8, frame.height * 0.35);
        row.style.setProperty("--opened", String(still ? 1 : smooth(progress) * 0.65 + 0.35));
      });
    },
  };
}
