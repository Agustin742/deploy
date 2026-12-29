import { clamp, smooth } from "../../domain/motion";
import type { Box, Frame, SceneTools } from "../motion/page-motion";
import { scatterOf, scatterTransform } from "./letter-scatter";

/** The letters of each topic of the training arrive apart, and join as the title goes up the screen. */
export function createTopicLetters({ parts, boxOf, still }: SceneTools) {
  const titles = parts("topic-title").map((heading) => {
    const letters = [...heading.children] as HTMLElement[];
    return { heading, letters, scatter: scatterOf(letters.length), box: { top: 0, height: 1 } as Box, fontSize: 0 };
  });

  return {
    measure() {
      titles.forEach((title) => {
        title.box = boxOf(title.heading);
        title.fontSize = parseFloat(getComputedStyle(title.heading).fontSize);
      });
    },
    update({ scroll, trail, height }: Frame) {
      if (still) return;
      titles.forEach(({ letters, scatter, box, fontSize }) => {
        const nearScreen = box.top - scroll <= height * 1.2 && box.top + box.height >= scroll - height * 0.2;
        if (!nearScreen) return;
        const apartness = 1 - smooth(clamp((trail + height - box.top) / (height * 0.62)));
        letters.forEach((letter, i) => {
          letter.style.transform = scatterTransform(scatter[i], apartness, fontSize);
        });
      });
    },
  };
}
