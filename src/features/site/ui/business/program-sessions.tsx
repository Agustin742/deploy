"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { ProgramSession } from "../../domain/business-content";
import { NARROW_WIDTH } from "../motion/page-motion";
import styles from "./business.module.css";

const HOVER_DELAY_MS = 90;
/** Scrolling makes the browser report a pointer that did not really move. */
const REAL_MOVE_PX = 3;

/** The six sessions side by side; the open one takes more room. On phones the one in the middle of the screen is lit. */
export function ProgramSessions({ sessions }: { sessions: readonly ProgramSession[] }) {
  const [open, setOpen] = useState(0);
  const list = useRef<HTMLOListElement>(null);
  const lastPoint = useRef({ x: -1, y: -1 });
  const aimed = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined" || typeof matchMedia === "undefined") return;
    if (!matchMedia(`(hover: none) and (max-width: ${NARROW_WIDTH}px)`).matches || !list.current) return;
    const items = [...list.current.children];
    const middle = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setOpen(items.indexOf(e.target))),
      { rootMargin: "-49.5% 0px -49.5% 0px" },
    );
    items.forEach((item) => middle.observe(item));
    return () => middle.disconnect();
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  const aim = (index: number | null) => {
    if (index === aimed.current) return;
    aimed.current = index;
    clearTimeout(timer.current);
    if (index !== null) timer.current = setTimeout(() => setOpen(index), HOVER_DELAY_MS);
  };

  const followPointer = (index: number) => (event: PointerEvent) => {
    const { x, y } = lastPoint.current;
    if (event.pointerType !== "mouse" || Math.hypot(event.clientX - x, event.clientY - y) < REAL_MOVE_PX) return;
    lastPoint.current = { x: event.clientX, y: event.clientY };
    aim(index);
  };

  return (
    <ol ref={list} className={styles.sessions} onPointerLeave={() => aim(null)}>
      {sessions.map(({ title, detail }, i) => (
        <li key={title} data-open={i === open || undefined} onPointerMove={followPointer(i)}>
          <button
            type="button"
            aria-expanded={i === open}
            onClick={() => setOpen(i)}
            onFocus={(e) => e.target.matches(":focus-visible") && setOpen(i)}
          >
            <b>{i + 1}</b>
            <span>{title}</span>
          </button>
          <p>{detail}</p>
        </li>
      ))}
    </ol>
  );
}
