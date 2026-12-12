import { flushSync } from "react-dom";

type WithTransitions = Document & { startViewTransition?: (update: () => void) => unknown };

/**
 * Runs a React state change inside a View Transition, so the layout moves smoothly instead of jumping.
 * Without browser support, or when the person prefers reduced motion, the change happens at once.
 */
export function withViewTransition(update: () => void): void {
  const doc = typeof document === "undefined" ? undefined : (document as WithTransitions);
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (!doc?.startViewTransition || reduce) {
    update();
    return;
  }
  doc.startViewTransition(() => flushSync(update));
}
