import { smooth } from "../motion";
import { during, gridMesh, SHEET_HEIGHT, type PaperMotion, type SheetMesh } from "./sheet";

/** Direction in which the sheet peels: from the bottom right corner, up and to the left. */
const ACROSS = -0.5;
const UP = Math.sqrt(1 - ACROSS * ACROSS);
const LONGEST_PEEL = -ACROSS + UP * SHEET_HEIGHT;

const GRID = gridMesh(30, 40);

/** Rolls the sheet around a cylinder that moves `peel` away from the bottom right corner. */
export function curl(mesh: SheetMesh, peel: number, radius: number, out: Float32Array): void {
  const { flat } = mesh;
  for (let i = 0, o = 0; i < flat.length; i += 2, o += 3) {
    const x = flat[i];
    const y = flat[i + 1];
    const beyond = peel - ((x - 0.5) * ACROSS + (y + SHEET_HEIGHT / 2) * UP);
    if (beyond <= 0) {
      out[o] = x;
      out[o + 1] = y;
      out[o + 2] = 0;
      continue;
    }
    const angle = Math.min(Math.PI, beyond / radius);
    const past = beyond - angle * radius;
    const moved = beyond - radius * Math.sin(angle) + past;
    out[o] = x + ACROSS * moved;
    out[o + 1] = y + UP * moved;
    out[o + 2] = radius * (1 - Math.cos(angle));
  }
}

const peelAt = (progress: number) => smooth(during(progress, 0, 0.5)) * LONGEST_PEEL * 0.8;

/** Progress at which the sheet has peeled as much as a hand already did. */
export function progressOfPeel(peel: number): number {
  let [low, high] = [0, 0.5];
  for (let i = 0; i < 16; i++) {
    const middle = (low + high) / 2;
    if (peelAt(middle) < peel) low = middle;
    else high = middle;
  }
  return low;
}

/** Peels from a corner, comes off and falls, turning over in the air. */
export const tear: PaperMotion = {
  mesh: GRID,
  seconds: 1.9,
  place(progress, room, out) {
    const peeling = during(progress, 0, 0.5);
    const falling = during(progress, 0.4, 1);
    curl(GRID, peelAt(progress) * (1 - falling * 0.45), 0.1 + peeling * 0.07 + falling * 0.3, out);
    if (falling === 0) return;

    const drop = (SHEET_HEIGHT - room.bottom + 0.6) * falling * falling - Math.sin(Math.PI * falling) * 0.12;
    const drift = Math.sin(falling * 5) * 0.16 - falling * 0.55;
    const roll = -falling * 0.8;
    const tumble = falling * 2.2;
    const [cosRoll, sinRoll, cosTumble, sinTumble] = [Math.cos(roll), Math.sin(roll), Math.cos(tumble), Math.sin(tumble)];
    for (let o = 0; o < out.length; o += 3) {
      const x = out[o] * cosRoll - out[o + 1] * sinRoll;
      const y = out[o] * sinRoll + out[o + 1] * cosRoll;
      const z = out[o + 2];
      out[o] = x + drift;
      out[o + 1] = y * cosTumble - z * sinTumble - drop;
      out[o + 2] = y * sinTumble + z * cosTumble + falling * 0.7;
    }
  },
};

/** The sheet at rest, with its corner a little up. */
export const liftCorner = (lift: number, out: Float32Array): void => curl(GRID, lift, 0.09 + lift * 0.1, out);
export const RESTING_MESH = GRID;
