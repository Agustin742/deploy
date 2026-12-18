import { progressAlong, smooth } from "../../domain/motion";
import { setFlag, type Box, type Frame, type SceneTools } from "../motion/page-motion";

/** The stairs go up one step after the other, and the colour floods the step under the pointer from where it came in. */
export function createMethodStairs({ part, parts, boxOf, still, touch, signal }: SceneTools) {
  const section = part("method");
  const steps = parts("method-step");
  let box: Box = { top: 0, height: 1 };
  let flooded: HTMLElement | null = null;

  const markEntry = (step: HTMLElement, event: PointerEvent) => {
    const { left, top } = step.getBoundingClientRect();
    step.style.setProperty("--entry-x", `${event.clientX - left}px`);
    step.style.setProperty("--entry-y", `${event.clientY - top}px`);
  };

  const flood = (step: HTMLElement | null, event?: PointerEvent) => {
    if (step === flooded) return;
    for (const changed of [flooded, step]) if (changed && event) markEntry(changed, event);
    if (flooded) setFlag(flooded, "data-on", false);
    if (step) setFlag(step, "data-on", true);
    flooded = step;
  };

  if (!touch) {
    const follow = (event: PointerEvent) => {
      flood(steps.find((step) => step.contains(event.target as Node)) ?? null, event);
    };
    window.addEventListener("pointermove", follow, { passive: true, signal });
    document.documentElement.addEventListener("pointerleave", (event) => flood(null, event), { signal });
  }

  const stepInTheMiddle = (screenHeight: number) =>
    steps.find((step) => {
      const { top, bottom } = step.getBoundingClientRect();
      return top < screenHeight / 2 && bottom > screenHeight / 2;
    }) ?? null;

  return {
    measure: () => {
      box = boxOf(section);
    },
    update({ scroll, trail, height, narrow }: Frame) {
      if (scroll <= box.top - height * 1.2 || scroll >= box.top + box.height) return;
      const [lead, delay, length] = narrow ? [0.74, 0.17, 0.3] : [0.96, 0.1, 0.5];
      steps.forEach((step, i) => {
        const progress = progressAlong(trail, box.top - height * (lead - i * delay), height * length);
        step.style.setProperty("--risen", String(still ? 1 : smooth(progress)));
      });
      if (touch) flood(stepInTheMiddle(height));
    },
  };
}
