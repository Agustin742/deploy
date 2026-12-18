/** Colours the frog skin can take. */
export type SkinTone = "blue" | "lime" | "pale" | "coral";

/** Flat colours a section can have behind its text. */
export type SectionTone = "night" | "paper" | "lime" | "blue" | "coral";

type Rgb = readonly [number, number, number];

export interface SkinPalette {
  dark: Rgb;
  base: Rgb;
  light: Rgb;
}

/** From the shaded side to the lit side of the skin, in 0..1 RGB as the shaders expect. */
export const SKIN_PALETTES: Record<SkinTone, SkinPalette> = {
  blue: { dark: [0.01, 0.022, 0.16], base: [0.105, 0.2, 0.93], light: [0.33, 0.62, 1] },
  lime: { dark: [0.045, 0.06, 0.012], base: [0.6, 0.74, 0.13], light: [0.93, 1, 0.6] },
  pale: { dark: [0.05, 0.06, 0.11], base: [0.56, 0.61, 0.78], light: [1, 1, 1] },
  coral: { dark: [0.1, 0.02, 0.015], base: [0.93, 0.27, 0.12], light: [1, 0.66, 0.42] },
};
