import { clamp, mix, smooth } from "../motion";
import { during, gridMesh, SHEET_HEIGHT, type PaperMotion, type Room } from "./sheet";

const MESH = gridMesh(26, 34);
/** Where the tongue sticks to the sheet. */
const STUCK: readonly [number, number] = [0.05, -0.12];
const PULL_START = 0.36;
const PULL_END = 0.64;
/** How much later the far corners follow. */
const TRAILING = 0.5;

const follow = (pull: number, distance: number): number => {
  const t = clamp((pull - distance * TRAILING) / (1 - TRAILING));
  return t * t * (2 - t);
};

/** The tongue sticks to the sheet and takes it all into the mouth. */
export const swallow: PaperMotion = {
  mesh: MESH,
  seconds: 3.3,
  place(progress, { mouth }, out) {
    const pull = during(progress, PULL_START, PULL_END);
    for (let i = 0, o = 0; o < out.length; i += 2, o += 3) {
      const x = MESH.flat[i];
      const y = MESH.flat[i + 1];
      const gone = follow(pull, clamp(Math.hypot(x - STUCK[0], y - STUCK[1])));
      const ripple = Math.sin(gone * Math.PI);
      out[o] = mix(x, mouth[0], gone) + ripple * Math.sin(y * 9) * 0.03;
      out[o + 1] = mix(y, mouth[1], gone);
      // In front of the frog, to go in through its mouth.
      out[o + 2] = ripple * (0.22 + Math.cos(x * 11) * 0.05) + smooth(clamp(pull * 3)) * 0.09;
    }
  },
};

export interface FrogPose {
  /** 0 hidden below the edge, 1 all the way up. */
  rise: number;
  /** Tip of the tongue, or `null` with the tongue inside. */
  tongue: readonly [number, number] | null;
  /** 0 to 1 while it swallows. */
  gulp: number;
}

/** Once swallowed, the sheet does not come out of the mouth: it comes up from below while the frog hides. */
export const isSwallowed = (progress: number): boolean => progress >= PULL_END;
export const COMING_UP_SECONDS = 1.1;

/** How far below its place the sheet is, from 1, out of sight, to 0. */
export const depthComingUp = (progress: number, { bottom }: Room): number => (SHEET_HEIGHT / 2 - bottom + 0.15) * progress * progress * progress;

export const frogHiding = (progress: number): FrogPose => ({ rise: smooth(during(progress, 0.3, 1)), tongue: null, gulp: 1 });

/** What the frog does while the sheet goes. */
export function frogPose(progress: number, { mouth }: Room): FrogPose {
  const rise = smooth(during(progress, 0, 0.2));
  const gulp = during(progress, PULL_END, 0.92);
  const shot = during(progress, 0.24, 0.32);
  const pull = during(progress, PULL_START, PULL_END - 0.08);
  const reach = shot * (1 - follow(pull, 0));
  const tongue = reach > 0.01 ? ([mix(mouth[0], STUCK[0], reach), mix(mouth[1], STUCK[1], reach)] as const) : null;
  return { rise, tongue, gulp };
}
