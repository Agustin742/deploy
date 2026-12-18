"use client";

import { useEffect, useRef } from "react";
import { countedValue, isFigure, type PersonFact } from "../../domain/people";
import styles from "./person-facts.module.css";

const COUNT_MS = 1400;
/** How much of a spot has to be on screen before it grows. */
const SEEN = 0.6;

const easeOut = (progress: number) => 1 - (1 - progress) ** 4;

/**
 * Facts about a person, each one inside a dark spot that grows over the skin when it comes into view.
 * Without script, or with reduced motion, the spots are already there.
 */
export function PersonFacts({ facts }: { facts: readonly PersonFact[] }) {
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (typeof matchMedia === "undefined" || typeof IntersectionObserver === "undefined") return;
    if (!list.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    return growWhenSeen(list.current);
  }, []);

  return (
    <ul ref={list} className={styles.facts}>
      {facts.map(({ value, label }) => (
        <li key={value}>
          <strong>{isFigure(value) ? <Figure value={value} /> : value}</strong>
          <span>{label}</span>
        </li>
      ))}
    </ul>
  );
}

/** It changes while it counts, so screen readers get only the final figure. */
function Figure({ value }: { value: string }) {
  return (
    <>
      <span aria-hidden="true" data-value={value}>
        {value}
      </span>
      <span className="sr-only">{value}</span>
    </>
  );
}

/** Returns how to stop it, with every fact back in its final state. */
function growWhenSeen(list: HTMLElement): () => void {
  const requests = new Map<HTMLElement, number>();

  const count = (figure: HTMLElement) => {
    const value = figure.dataset.value ?? "";
    const startedAt = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - startedAt) / COUNT_MS));
      figure.textContent = countedValue(value, easeOut(progress));
      if (progress < 1) requests.set(figure, requestAnimationFrame(step));
    };
    requests.set(figure, requestAnimationFrame(step));
  };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        target.toggleAttribute("data-grown", true);
        const figure = target.querySelector<HTMLElement>("[data-value]");
        if (figure) count(figure);
      }
    },
    { threshold: SEEN },
  );

  list.toggleAttribute("data-armed", true);
  for (const fact of list.children) observer.observe(fact);

  return () => {
    observer.disconnect();
    for (const [figure, request] of requests) {
      cancelAnimationFrame(request);
      figure.textContent = figure.dataset.value ?? "";
    }
    list.removeAttribute("data-armed");
  };
}
