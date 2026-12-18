import { useCallback, useEffect, useRef, type PointerEvent } from "react";

const HOVER_DELAY_MS = 90;
/** Scrolling makes the browser report a pointer that did not really move. */
const REAL_MOVE_PX = 3;

/** Chooses the item of a list the mouse really points at: not one it crosses, nor one the scroll brings under it. */
export function useAim(choose: (index: number) => void) {
  const lastPoint = useRef({ x: -1, y: -1 });
  const aimed = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const aim = useCallback(
    (index: number | null) => {
      if (index === aimed.current) return;
      aimed.current = index;
      clearTimeout(timer.current);
      if (index !== null) timer.current = setTimeout(() => choose(index), HOVER_DELAY_MS);
    },
    [choose],
  );

  const follow = (index: number) => (event: PointerEvent) => {
    const { x, y } = lastPoint.current;
    if (event.pointerType !== "mouse" || Math.hypot(event.clientX - x, event.clientY - y) < REAL_MOVE_PX) return;
    lastPoint.current = { x: event.clientX, y: event.clientY };
    aim(index);
  };

  return { follow, leave: () => aim(null) };
}
