import { describe, expect, it } from "vitest";
import { bounceHeight } from "./crumple";
import { LEAF_MOTIONS, leafKinds, type LeafKind } from "./leaf-kinds";
import { SHEET_HEIGHT, type Room } from "./sheet";
import { depthComingUp, frogHiding, frogPose } from "./swallow";
import { curl, progressOfPeel, RESTING_MESH, tear } from "./tear";

const room: Room = { left: -2.4, right: 0.9, top: 0.9, bottom: -1, mouth: [0.2, -0.7] };
const KINDS = Object.keys(LEAF_MOTIONS) as LeafKind[];

const placed = (kind: LeafKind, progress: number) => {
  const { mesh, place } = LEAF_MOTIONS[kind];
  const out = new Float32Array((mesh.flat.length / 2) * 3);
  place(progress, room, out);
  return { mesh, out };
};

describe("leafKinds", () => {
  it("takes turns and leaves the last one for the frog", () => {
    expect(leafKinds(5)).toEqual(["classic", "airmail", "squared", "classic", "frog"]);
    expect(leafKinds(1)).toEqual(["frog"]);
    expect(leafKinds(0)).toEqual([]);
  });
});

describe.each(KINDS)("the %s leaf", (kind) => {
  it("starts flat and in its place", () => {
    const { mesh, out } = placed(kind, 0);
    for (let i = 0; i < mesh.flat.length / 2; i++) {
      expect(out[i * 3]).toBeCloseTo(mesh.flat[i * 2], 4);
      expect(out[i * 3 + 1]).toBeCloseTo(mesh.flat[i * 2 + 1], 4);
      expect(out[i * 3 + 2]).toBeCloseTo(0, 4);
    }
  });

  it("never loses a vertex on the way, and ends out of sight", () => {
    for (let p = 0; p <= 1; p += 0.02) expect(placed(kind, p).out.every(Number.isFinite)).toBe(true);
    const { out } = placed(kind, 1);
    for (let o = 0; o < out.length; o += 3) {
      const away = out[o] < room.left || out[o + 1] < room.bottom;
      const inMouth = Math.hypot(out[o] - room.mouth[0], out[o + 1] - room.mouth[1]) < 0.001;
      expect(away || inMouth).toBe(true);
    }
  });
});

it("folds the plane without stretching the paper", () => {
  const flat = placed("airmail", 0);
  for (const progress of [0.12, 0.25, 0.36, 0.44]) {
    const { mesh, out } = placed("airmail", progress);
    const size = Math.max(0.72, 1 - during(progress));
    for (let t = 0; t < mesh.triangles.length; t += 3) {
      const [a, b] = [mesh.triangles[t], mesh.triangles[t + 1]];
      const length = (p: Float32Array) => Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]);
      expect(length(out)).toBeLessThanOrEqual(length(flat.out) + 0.03);
      expect(length(out)).toBeGreaterThanOrEqual(length(flat.out) * size - 0.03);
    }
  }
  function during(p: number) {
    return p > 0.3 ? 0.28 : 0;
  }
});

it("bounces lower each time", () => {
  expect(bounceHeight(0)).toBe(1);
  expect(bounceHeight(0.49)).toBeCloseTo(0.3);
  expect(bounceHeight(0.75)).toBeCloseTo(0.12);
  expect(bounceHeight(1)).toBe(0);
});

it("shows the tongue only between coming up and swallowing", () => {
  expect(frogPose(0, room)).toEqual({ rise: 0, tongue: null, gulp: 0 });
  expect(frogPose(0.34, room).tongue).not.toBeNull();
  expect(frogPose(1, room)).toEqual({ rise: 1, tongue: null, gulp: 1 });
});

it("goes on tearing from where the hand left the corner", () => {
  const size = (RESTING_MESH.flat.length / 2) * 3;
  const [torn, pulled] = [new Float32Array(size), new Float32Array(size)];
  const progress = progressOfPeel(0.5);
  tear.place(progress, room, torn);
  curl(RESTING_MESH, 0.5, 0.1 + progress * 2 * 0.07, pulled);
  torn.forEach((value, i) => expect(value).toBeCloseTo(pulled[i], 2));
});

it("brings the swallowed sheet up from below while the frog hides", () => {
  expect(SHEET_HEIGHT / 2 - depthComingUp(1, room)).toBeLessThan(room.bottom);
  expect(depthComingUp(0, room)).toBe(0);
  expect(frogHiding(1)).toEqual(frogPose(1, room));
  expect(frogHiding(0).rise).toBe(0);
});
