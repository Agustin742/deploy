import { mix, smooth } from "../motion";
import { during, gridMesh, seededRandom, type PaperMotion } from "./sheet";

const MESH = gridMesh(13, 17, { faceted: true, jitter: 0.7 });
const BALL = 0.21;

/** Where each vertex ends in the ball, and how far it goes out on the way there. */
const CREASED = (() => {
  const random = seededRandom(1207);
  const count = MESH.flat.length / 2;
  const ball = new Float32Array(count * 3);
  const bulge = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    // Neighbours stay more or less together, so the ball still looks like one sheet.
    const around = MESH.flat[i * 2] * 5.2 + (random() - 0.5) * 1.5;
    const height = Math.sin(MESH.flat[i * 2 + 1] * 3.6 + (random() - 0.5) * 1.1);
    const radius = BALL * (0.72 + random() * 0.4);
    const ring = Math.sqrt(1 - height * height);
    ball.set([Math.sin(around) * ring * radius, height * radius, Math.cos(around) * ring * radius], i * 3);
    bulge[i] = (random() - 0.35) * 0.34;
  }
  return { ball, bulge };
})();

/** Height of a ball that falls and bounces, from 1 at the start to 0 on the floor. */
export function bounceHeight(time: number): number {
  const landings = [
    { at: 0, until: 0.34, height: 1 },
    { at: 0.34, until: 0.64, height: 0.3 },
    { at: 0.64, until: 0.86, height: 0.12 },
    { at: 0.86, until: 1, height: 0.04 },
  ];
  const { at, until, height } = landings.find((landing) => time < landing.until) ?? { at: 1, until: 2, height: 0 };
  const t = (time - at) / (until - at);
  return at === 0 ? height * (1 - t * t) : height * 4 * t * (1 - t);
}

/** Gets crumpled into a ball that bounces out along the floor. */
export const crumple: PaperMotion = {
  mesh: MESH,
  seconds: 2.5,
  place(progress, room, out) {
    const squeeze = during(progress, 0.03, 0.4);
    // Closes in three squeezes, like a hand would do it.
    const closed = smooth(Math.min(1, squeeze + Math.sin(squeeze * Math.PI * 6) * 0.035));
    const rolling = during(progress, 0.42, 1);
    const floor = room.bottom + BALL * 0.95;
    const centreY = rolling ? floor - bounceHeight(rolling) * floor : 0;
    const travelled = rolling * (room.left - 0.6);
    const turn = -travelled / BALL / 1.6 + closed * 0.5;
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    for (let i = 0, o = 0; o < out.length; i++, o += 3) {
      const x = mix(MESH.flat[i * 2], CREASED.ball[o], closed);
      const y = mix(MESH.flat[i * 2 + 1], CREASED.ball[o + 1], closed);
      out[o] = x * cos - y * sin + travelled;
      out[o + 1] = x * sin + y * cos + centreY;
      out[o + 2] = CREASED.ball[o + 2] * closed + CREASED.bulge[i] * Math.sin(Math.PI * Math.min(1, closed * 1.1)) + closed * 0.3;
    }
  },
};
