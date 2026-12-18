import type { SkinPose } from "./home-poses";

/** How the skin sits behind each event: always on the side of the picture, never twice in a row the same. */
export function eventPose(index: number, aspect: number): SkinPose {
  const wide = aspect > 1;
  // On screens that are not very wide the body moves further away from the text.
  const aside = Math.max(0, 1.6 - aspect) * 0.5;
  const light = [0.35, 0.95] as const;
  const poses: SkinPose[] = [
    { zoom: 1, spotSize: 1, pan: [3, 5], body: wide ? [aspect * 0.66 + aside, -0.12, 0.98] : [0.3, 0.5, 0.62], light, tone: "blue" },
    { zoom: 1.15, spotSize: 0.85, pan: [5.1, 5.1], body: wide ? [aspect * 0.5 + aside, 0.62, 1] : [-0.2, 0.62, 0.66], light, tone: "coral" },
    { zoom: 0.9, spotSize: 1.05, pan: [4.3, 5.5], body: wide ? [aspect * 0.76 + aside, 0.16, 1.06] : [0.36, 0.42, 0.6], light, tone: "pale" },
    { zoom: 1.05, spotSize: 0.8, pan: [3.9, 5.3], body: wide ? [aspect * 0.56 + aside, -0.66, 1.02] : [0.02, 0.66, 0.7], light, tone: "lime" },
  ];
  return poses[index % poses.length];
}
