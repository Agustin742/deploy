"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { pageChangeOf } from "../../domain/page-change";
import { createSkinCurtain, type CurtainFrame, type SkinCurtain } from "../../infrastructure/skin/skin-curtain";
import styles from "./page-transition.module.css";

const COVER_MS = 800;
const OPEN_MS = 900;
const CENTRE = [0.5, 0.5] as const;
/** A late frame slows the movement down instead of making it jump. */
const LONGEST_FRAME_MS = 34;
/** The page ahead paints its first frame under the skin. */
const SETTLE_MS = 60;
const FONTS_LIMIT_MS = 1500;
/** If the page ahead never arrives, the skin opens again over the current one. */
const GIVE_UP_MS = 8000;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const prefersStill = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function play(curtain: SkinCurtain, durationMs: number, frame: Omit<CurtainFrame, "progress">): Promise<void> {
  return new Promise((resolve) => {
    let elapsed = 0;
    let previous = performance.now();
    const step = (now: number) => {
      elapsed += Math.min(LONGEST_FRAME_MS, now - previous);
      previous = now;
      const x = Math.min(1, elapsed / durationMs);
      curtain.draw({ ...frame, progress: x - Math.sin(x * 2 * Math.PI) * 0.07 });
      if (x < 1) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
}

const isPlainClick = (event: MouseEvent) =>
  event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;

/** Where the click was, from the bottom left corner. The keyboard clicks at 0,0: then it starts in the middle. */
const originOf = ({ clientX, clientY }: MouseEvent): CurtainFrame["origin"] =>
  clientX || clientY ? [clientX / window.innerWidth, 1 - clientY / window.innerHeight] : CENTRE;

/**
 * Change of page through the frog skin. The spots grow from the click until they cover the screen with the colour of
 * the page ahead; there, the same spots open and show it. It lives in the layout, so it outlasts both pages.
 */
export function PageTransition() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  /** Told by the effect below when the page ahead is on screen. */
  const arrival = useRef<{ path: string; resolve(): void } | null>(null);

  useEffect(() => {
    if (arrival.current?.path === pathname) arrival.current.resolve();
  }, [pathname]);

  useEffect(() => {
    if (typeof matchMedia === "undefined") return;
    const element = canvas.current!;
    const stopped = new AbortController();
    let curtain: SkinCurtain | null | undefined;
    let changing = false;
    const getCurtain = () => (curtain === undefined ? (curtain = createSkinCurtain(element)) : curtain);

    const change = async (skin: SkinCurtain, { href, path, tone }: NonNullable<ReturnType<typeof pageChangeOf>>, origin: CurtainFrame["origin"]) => {
      changing = true;
      skin.prepare(tone);
      skin.draw({ progress: 0, origin, opening: false });
      element.hidden = false;
      await play(skin, COVER_MS, { origin, opening: false });

      if (!stopped.signal.aborted) {
        const arrived = new Promise<void>((resolve) => {
          arrival.current = { path, resolve };
        });
        router.push(href);
        await Promise.race([arrived, wait(GIVE_UP_MS)]);
        arrival.current = null;
        // The style sheet of the tool scrolls smoothly, and the page ahead would be seen travelling to its top.
        if (!href.includes("#")) window.scrollTo({ top: 0, behavior: "instant" });
        await Promise.race([document.fonts.ready, wait(FONTS_LIMIT_MS)]);
        await wait(SETTLE_MS);
        await play(skin, OPEN_MS, { origin: CENTRE, opening: true });
      }
      element.hidden = true;
      changing = false;
    };

    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.("a");
      if (!link?.href || link.target || event.defaultPrevented || !isPlainClick(event)) return;
      const next = pageChangeOf(new URL(link.href), new URL(window.location.href));
      if (!next) return;
      if (changing) return event.preventDefault();
      const skin = prefersStill() ? null : getCurtain();
      if (!skin) return;
      event.preventDefault();
      void change(skin, next, originOf(event));
    };

    // Before the click reaches the link of Next, which would change the page at once.
    document.addEventListener("click", onClick, { capture: true, signal: stopped.signal });
    return () => {
      stopped.abort();
      element.hidden = true;
    };
  }, [router]);

  return <canvas ref={canvas} className={styles.curtain} aria-hidden="true" hidden />;
}
