import { setFlag } from "../motion/page-motion";

/** The colour floods the step under the pointer, from where the pointer came in. */
export function followMethodSteps(steps: readonly HTMLElement[], signal: AbortSignal): void {
  let flooded: HTMLElement | null = null;

  const markEntry = (step: HTMLElement, event: PointerEvent) => {
    const { left, top } = step.getBoundingClientRect();
    step.style.setProperty("--entry-x", `${event.clientX - left}px`);
    step.style.setProperty("--entry-y", `${event.clientY - top}px`);
  };

  const flood = (step: HTMLElement | null, event: PointerEvent) => {
    if (step === flooded) return;
    for (const changed of [flooded, step]) if (changed) markEntry(changed, event);
    if (flooded) setFlag(flooded, "data-on", false);
    if (step) setFlag(step, "data-on", true);
    flooded = step;
  };

  const follow = (event: PointerEvent) => flood(steps.find((step) => step.contains(event.target as Node)) ?? null, event);
  window.addEventListener("pointermove", follow, { passive: true, signal });
  document.documentElement.addEventListener("pointerleave", (event) => flood(null, event), { signal });
}
