import { progressAlong } from "../../domain/motion";
import { setFlag, type Box, type Frame, type SceneTools } from "./page-motion";

interface Stretch {
  start: number;
  length: number;
}

/** From the bottom of the screen until most of the text went up. */
const wholeSection = (box: Box, screen: number): Stretch => ({ start: box.top - screen * 0.8, length: box.height * 0.85 });

/** Lights the words of a `Reading` section one by one as it goes up the screen. */
export function createReading({ part, boxOf, still }: SceneTools, stretchOf = wholeSection) {
  const section = part("reading");
  const words = [...section.querySelectorAll<HTMLElement>("p > span")];
  let box: Box = { top: 0, height: 1 };
  let lit = -1;
  setFlag(section, "data-armed", !still);

  return {
    measure: () => {
      box = boxOf(section);
    },
    update({ trail, height }: Frame) {
      const { start, length } = stretchOf(box, height);
      const progress = still ? 1 : progressAlong(trail, start, length);
      const count = Math.ceil(progress * words.length);
      if (count === lit) return;
      lit = count;
      words.forEach((word, i) => setFlag(word, "data-lit", i < count));
    },
  };
}
