import { Spring, type SpringFeel } from "../../domain/motion";
import type { Frame } from "../motion/page-motion";
import type { Pointer } from "./pointer";

const BOUNCY: SpringFeel = { stiffness: 170, damping: 13, mass: 0.8 };
const REACH_PX = 95;

/** A button that leans towards the pointer when it comes near. */
export function createMagneticLink(link: HTMLElement, pointer: Pointer) {
  const shiftX = new Spring(0, BOUNCY);
  const shiftY = new Spring(0, BOUNCY);
  return ({ dt }: Frame) => {
    const { left, top, width, height } = link.getBoundingClientRect();
    const fromX = pointer.x - left - width / 2 + shiftX.value;
    const fromY = pointer.y - top - height / 2 + shiftY.value;
    const near = Math.hypot(fromX / 1.6, fromY) < REACH_PX;
    shiftX.target = near ? fromX * 0.28 : 0;
    shiftY.target = near ? fromY * 0.38 : 0;
    link.style.transform = `translate(${shiftX.advance(dt)}px, ${shiftY.advance(dt)}px)`;
  };
}
