"use client";

import { useEffect } from "react";

const REDUCED = "(prefers-reduced-motion: reduce)";

/**
 * Opts the landing into its motion layer. Without this (no JS, or reduced motion) the root never
 * gets `motion-ready`, so every reveal target stays visible. Renders nothing.
 */
export function LandingMotion() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>("[data-landing]");
    if (!root || typeof IntersectionObserver === "undefined" || typeof matchMedia === "undefined") return;

    const reduced = matchMedia(REDUCED);
    let observers: IntersectionObserver[] = [];

    const observe = (
      selector: string,
      options: IntersectionObserverInit,
      onChange: (el: Element, visible: boolean) => void,
    ) => {
      const io = new IntersectionObserver((entries) => {
        for (const e of entries) onChange(e.target, e.isIntersecting);
      }, options);
      root.querySelectorAll(selector).forEach((el) => io.observe(el));
      observers.push(io);
    };

    const stop = () => {
      observers.forEach((io) => io.disconnect());
      observers = [];
      root.classList.remove("motion-ready");
    };

    const start = () => {
      stop();
      root.classList.add("motion-ready");
      const reveal = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (!e.isIntersecting) continue;
            e.target.classList.add("is-in");
            reveal.unobserve(e.target);
          }
        },
        { rootMargin: "0px 0px -8% 0px", threshold: 0.05 },
      );
      root.querySelectorAll(".lp-reveal").forEach((el) => reveal.observe(el));
      observers.push(reveal);

      // A service is lit while it crosses a thin band around the viewport center.
      observe(".lp-svc", { rootMargin: "-46% 0px -46% 0px" }, (el, on) => el.classList.toggle("is-lit", on));
      // The marquee does not run while it is offscreen.
      observe(".lp-marquee", {}, (el, on) => el.classList.toggle("is-offscreen", !on));
    };

    const sync = () => (reduced.matches ? stop() : start());
    sync();
    reduced.addEventListener("change", sync);
    return () => {
      reduced.removeEventListener("change", sync);
      stop();
    };
  }, []);

  return null;
}
