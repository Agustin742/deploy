import { Spring, type SpringFeel } from "../../domain/motion";
import type { Frame } from "../motion/page-motion";
import type { Pointer } from "./pointer";

const BOUNCY: SpringFeel = { stiffness: 170, damping: 13, mass: 0.8 };
/** How far the pointer reaches: bigger is further. */
const REACH = 16000;

interface Letter {
  element: HTMLElement;
  x: number;
  /** Measured from the top of the page. */
  y: number;
  shiftX: Spring;
  shiftY: Spring;
}

/** The letters of the big title step aside when the pointer comes near. */
export function createTitleLetters(title: HTMLElement, pointer: Pointer, enabled: boolean) {
  let letters: Letter[] = [];

  return {
    measure() {
      if (!enabled) return;
      letters = [...title.querySelectorAll<HTMLElement>("[data-letter]")].map((element) => {
        element.style.transform = "";
        const { left, top, width, height } = element.getBoundingClientRect();
        return {
          element,
          x: left + width / 2,
          y: top + height / 2 + window.scrollY,
          shiftX: new Spring(0, BOUNCY),
          shiftY: new Spring(0, BOUNCY),
        };
      });
    },
    update({ scroll, dt }: Frame) {
      for (const { element, x, y, shiftX, shiftY } of letters) {
        const fromX = x - pointer.x;
        const fromY = y - scroll - pointer.y;
        const push = Math.exp(-(fromX * fromX + fromY * fromY) / REACH);
        shiftX.target = fromX * push * 0.16;
        shiftY.target = fromY * push * 0.34 - push * 9;
        element.style.transform = `translate(${shiftX.advance(dt)}px, ${shiftY.advance(dt)}px)`;
      }
    },
  };
}
