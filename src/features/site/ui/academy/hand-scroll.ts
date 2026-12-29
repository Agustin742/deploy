import type { ReadingStop } from "../../domain/reading-stop";

const DOWN_KEYS = [" ", "PageDown", "ArrowDown"];

/** Tells the stop what the hand does, and keeps the page still while it holds. */
export function listenToHand(stop: ReadingStop, signal: AbortSignal): void {
  let fingerY = 0;
  const push = (event: Event, down: boolean) => {
    stop.push(performance.now(), down);
    if (stop.holding && event.cancelable) event.preventDefault();
  };
  const active = { passive: false, signal } as const;

  window.addEventListener("wheel", (event) => !event.ctrlKey && event.deltaY !== 0 && push(event, event.deltaY > 0), active);
  window.addEventListener("touchstart", ({ touches }) => (fingerY = touches[0].clientY), { passive: true, signal });
  window.addEventListener(
    "touchmove",
    (event) => {
      const y = event.touches[0].clientY;
      if (event.touches.length === 1 && y !== fingerY) push(event, y < fingerY);
      fingerY = y;
    },
    active,
  );
  window.addEventListener("keydown", (event) => (DOWN_KEYS.includes(event.key) ? push(event, !event.shiftKey) : stop.release()), { signal });
  window.addEventListener("click", () => stop.release(), { capture: true, signal });
}
