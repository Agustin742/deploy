import type { SkinTone } from "./tones";

/** How the skin sits behind each moment of the home. */
export interface SkinPose {
  zoom: number;
  spotSize: number;
  pan: readonly [number, number];
  /** Centre and radius of the round body the skin covers. */
  body: readonly [number, number, number];
  /** Where the light comes from. */
  light: readonly [number, number];
  tone: SkinTone;
}

const FROM_ABOVE = [0.35, 0.95] as const;
const FROM_BELOW = [0.3, -0.85] as const;

/** On screens that are not very wide the body moves further away from the text. */
const narrowing = (aspect: number) => Math.max(0, 1.6 - aspect);

/** Opening: the same body, with another piece of skin for each need under the pointer. */
export function heroPose(way: number, aspect: number): SkinPose {
  const body = aspect > 1 ? ([aspect * 0.7 + narrowing(aspect) * 0.75, -0.34, 0.92] as const) : ([0.6, -0.62, 0.62] as const);
  const skins = [
    { zoom: 1, spotSize: 1, pan: [3, 5] },
    { zoom: 1.25, spotSize: 0.85, pan: [3.4, 5.2] },
    { zoom: 0.85, spotSize: 1.1, pan: [2.6, 5.3] },
    { zoom: 1.08, spotSize: 0.6, pan: [3.5, 4.7] },
    { zoom: 0.95, spotSize: 0.9, pan: [2.9, 4.6] },
  ] as const;
  return { ...skins[way], body, light: FROM_ABOVE, tone: "blue" };
}

/** The skin fills the picture: before the first scene and, in the colour of the last one, after it. */
export function fullPose(aspect: number, last: boolean): SkinPose {
  const body = aspect > 1 ? ([0, -0.2, 1.7] as const) : ([0.1, -0.1, 1.7] as const);
  return last
    ? { zoom: 1, spotSize: 0.85, pan: [5.6, 5.1], body, light: FROM_ABOVE, tone: "coral" }
    : { zoom: 1, spotSize: 1, pan: [3, 5], body, light: FROM_ABOVE, tone: "blue" };
}

export function scenePose(index: number, aspect: number): SkinPose {
  const wide = aspect > 1;
  const light = wide ? FROM_ABOVE : FROM_BELOW;
  const aside = narrowing(aspect) * 0.6;
  const poses: SkinPose[] = [
    { zoom: 1.1, spotSize: 0.85, pan: [3.9, 5.3], body: wide ? [aspect * 0.52, 0.12, 0.74] : [0.22, 0.62, 0.6], light, tone: "lime" },
    { zoom: 0.88, spotSize: 1.05, pan: [4.3, 5.5], body: wide ? [-aspect * 0.5 - aside, -0.12, 0.8] : [-0.25, 0.66, 0.66], light, tone: "pale" },
    { zoom: 1.05, spotSize: 0.7, pan: [4.7, 5.3], body: wide ? [0.12 * aspect, -1.42, 1.42] : [0.1, 1, 0.92], light, tone: "blue" },
    { zoom: 0.95, spotSize: 0.9, pan: [5.1, 5.1], body: wide ? [-aspect * 0.56, 0.16, 0.78] : [-0.2, 0.64, 0.62], light, tone: "coral" },
  ];
  return poses[index];
}

export const footerPose = (aspect: number): SkinPose => ({
  zoom: 0.8,
  spotSize: 1.05,
  pan: [4.3, 5.6],
  body: aspect > 1 ? [aspect * 0.62, 0.1, 1.02] : [0.36, -0.36, 0.46],
  light: aspect > 1 ? [-0.5, 0.85] : FROM_ABOVE,
  tone: "lime",
});
