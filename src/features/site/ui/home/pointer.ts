/** Last place of the pointer. Far away until it enters the page, so nothing reacts to it. */
export interface Pointer {
  x: number;
  y: number;
}

const FAR_AWAY = -9999;

export function trackPointer(signal: AbortSignal): Pointer {
  const pointer = { x: FAR_AWAY, y: FAR_AWAY };
  const follow = (event: PointerEvent) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  };
  const forget = () => {
    pointer.x = FAR_AWAY;
    pointer.y = FAR_AWAY;
  };
  window.addEventListener("pointermove", follow, { passive: true, signal });
  document.documentElement.addEventListener("pointerleave", forget, { signal });
  return pointer;
}
