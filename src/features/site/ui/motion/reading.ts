import { clamp, progressAlong } from "../../domain/motion";
import { setFlag, type Box, type Frame, type SceneTools } from "./page-motion";

interface Stretch {
  start: number;
  length: number;
}

/** From the first line coming in until the whole text can be seen: by the time it is in the middle, it is complete. */
const untilAllSeen = (text: Box, screen: number): Stretch => ({
  start: text.top - screen * 0.88,
  length: text.height + screen * 0.04,
});

const WORDS_PER_SECOND = 34;

/** Lights the words of a `Reading` section one by one as it goes up the screen, never all at once. */
export function createReading({ part, boxOf, still }: SceneTools, stretchOf = untilAllSeen) {
  const section = part("reading");
  const words = [...section.querySelectorAll<HTMLElement>("p > span")];
  let text: Box = { top: 0, height: 1 };
  let reached = 0;
  let lit = -1;
  setFlag(section, "data-armed", !still);

  return {
    measure: () => {
      const first = boxOf(words[0]);
      const last = boxOf(words[words.length - 1]);
      text = { top: first.top, height: last.top + last.height - first.top };
    },
    update({ trail, height, dt }: Frame) {
      const { start, length } = stretchOf(text, height);
      const target = still ? words.length : Math.ceil(progressAlong(trail, start, length) * words.length);
      const most = still ? Infinity : WORDS_PER_SECOND * dt;
      reached += clamp(target - reached, -most, most);
      const count = Math.ceil(reached);
      if (count === lit) return;
      lit = count;
      words.forEach((word, i) => setFlag(word, "data-lit", i < count));
    },
  };
}
