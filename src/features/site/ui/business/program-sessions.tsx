"use client";

import { useEffect, useRef, useState } from "react";
import type { ProgramSession } from "../../domain/business-content";
import { NARROW_WIDTH } from "../motion/page-motion";
import { useAim } from "../motion/use-aim";
import styles from "./business.module.css";

/** The six sessions side by side; the open one takes more room. On phones the one in the middle of the screen is lit. */
export function ProgramSessions({ sessions }: { sessions: readonly ProgramSession[] }) {
  const [open, setOpen] = useState(0);
  const list = useRef<HTMLOListElement>(null);
  const { follow, leave } = useAim(setOpen);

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

  return (
    <ol ref={list} className={styles.sessions} onPointerLeave={leave}>
      {sessions.map(({ title, detail }, i) => (
        <li key={title} data-open={i === open || undefined} onPointerMove={follow(i)}>
          <div className={styles.sessionSkin} aria-hidden="true" />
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
