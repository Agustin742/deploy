"use client";

import { useEffect, useRef } from "react";
import styles from "../shell/site.module.css";
import { startPageMotion, type PageDefinition } from "./page-motion";

/**
 * Canvas with the live skin, and the movement of the page around it. The page is complete without it:
 * the server sends every text, and this only adds movement on top.
 */
export function SkinMotion({ definition }: { definition: PageDefinition }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (typeof matchMedia === "undefined" || typeof ResizeObserver === "undefined") return;
    const root = canvas.current?.closest<HTMLElement>("[data-site]");
    return root ? startPageMotion(root, definition) : undefined;
  }, [definition]);

  return <canvas ref={canvas} data-part="skin" className={styles.skin} aria-hidden="true" />;
}
