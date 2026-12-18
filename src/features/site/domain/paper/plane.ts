import { mix, smooth } from "../motion";
import { during, SHEET_HEIGHT, type PaperMotion, type Room, type SheetMesh } from "./sheet";

type Point = [number, number];
interface Corner {
  flat: Point;
  /** Where the corner is once the folds so far are done. */
  folded: Point;
}
interface Facet {
  corners: Corner[];
  /** Folds this piece of paper takes part in. */
  folds: number[];
}
/** A crease: the line through `at` along `along`. What is on its left is folded over, towards the viewer. */
interface Crease {
  at: Point;
  along: Point;
  start: number;
  end: number;
}

const NOSE: Point = [0, SHEET_HEIGHT / 2];
const NARROW = Math.PI / 8;
const KEEL = 0.085;

/** Both corners to the middle, twice: the paper plane everybody learned at school. */
const CREASES: Crease[] = [
  { at: NOSE, along: [-Math.SQRT1_2, -Math.SQRT1_2], start: 0.05, end: 0.16 },
  { at: NOSE, along: [Math.SQRT1_2, -Math.SQRT1_2], start: 0.08, end: 0.19 },
  { at: NOSE, along: [-Math.sin(NARROW), -Math.cos(NARROW)], start: 0.18, end: 0.28 },
  { at: NOSE, along: [Math.sin(NARROW), -Math.cos(NARROW)], start: 0.21, end: 0.31 },
];
// The left creases fold what is on their right.
const SIDES = [-1, 1, -1, 1];

const sideOf = ({ at, along }: Crease, side: number, [x, y]: Point) => side * (along[0] * (y - at[1]) - along[1] * (x - at[0]));

const mirror = ({ at, along }: Crease, [x, y]: Point): Point => {
  const t = (x - at[0]) * along[0] + (y - at[1]) * along[1];
  return [2 * (at[0] + along[0] * t) - x, 2 * (at[1] + along[1] * t) - y];
};

/** The part of a facet for which `distance` is positive. */
function keep(corners: Corner[], distance: (point: Point) => number): Corner[] {
  const kept: Corner[] = [];
  corners.forEach((corner, i) => {
    const next = corners[(i + 1) % corners.length];
    const a = distance(corner.folded);
    const b = distance(next.folded);
    if (a >= 0) kept.push(corner);
    if (a * b < 0) {
      const t = a / (a - b);
      const between = (p: Point, q: Point): Point => [mix(p[0], q[0], t), mix(p[1], q[1], t)];
      kept.push({ flat: between(corner.flat, next.flat), folded: between(corner.folded, next.folded) });
    }
  });
  return kept.length > 2 ? kept : [];
}

/** Cuts the sheet along every crease, so that each piece stays flat while the plane folds. */
function creasedFacets(): Facet[] {
  const half = SHEET_HEIGHT / 2;
  const sheet = ([[-0.5, -half], [0.5, -half], [0.5, half], [-0.5, half]] as Point[]).map((p): Corner => ({ flat: p, folded: p }));
  let facets: Facet[] = [{ corners: sheet, folds: [] }];
  CREASES.forEach((crease, index) => {
    const distance = (point: Point) => sideOf(crease, SIDES[index], point);
    facets = facets.flatMap(({ corners, folds }) => [
      { corners: keep(corners, (p) => -distance(p)), folds },
      {
        corners: keep(corners, distance).map(({ flat, folded }) => ({ flat, folded: mirror(crease, folded) })),
        folds: [...folds, index],
      },
    ]);
  });
  // The last creases run along the body: the middle one and the two where the wings start.
  for (const x of [0, -KEEL, KEEL]) {
    facets = facets.flatMap(({ corners, folds }) => [
      { corners: keep(corners, (p) => p[0] - x), folds },
      { corners: keep(corners, (p) => x - p[0]), folds },
    ]);
  }
  return facets.filter(({ corners }) => corners.length > 2);
}

interface FoldedMesh extends SheetMesh {
  /** Folds of each vertex. */
  folds: number[][];
  /** -1 for the left half of the plane, 1 for the right one. */
  halves: number[];
}

function foldedMesh(): FoldedMesh {
  const flat: number[] = [];
  const triangles: number[] = [];
  const folds: number[][] = [];
  const halves: number[] = [];
  for (const facet of creasedFacets()) {
    const first = folds.length;
    const half = Math.sign(facet.corners.reduce((sum, { folded }) => sum + folded[0], 0));
    for (const { flat: point } of facet.corners) {
      flat.push(...point);
      folds.push(facet.folds);
      halves.push(half);
    }
    for (let i = 2; i < facet.corners.length; i++) triangles.push(first, first + i - 1, first + i);
  }
  return { flat: new Float32Array(flat), triangles: new Uint16Array(triangles), faceted: true, folds, halves };
}

const MESH = foldedMesh();

type Vector = [number, number, number];

/** Turns a point around a crease. */
function foldOver([x, y, z]: Vector, { at, along }: Crease, side: number, angle: number): Vector {
  const t = (x - at[0]) * along[0] + (y - at[1]) * along[1];
  const baseX = at[0] + along[0] * t;
  const baseY = at[1] + along[1] * t;
  // Away from the crease, on the side that folds.
  const outX = -along[1] * side;
  const outY = along[0] * side;
  const distance = (x - baseX) * outX + (y - baseY) * outY;
  const across = distance * Math.cos(angle) - z * Math.sin(angle);
  return [baseX + outX * across, baseY + outY * across, distance * Math.sin(angle) + z * Math.cos(angle)];
}

const normalized = ([x, y, z]: Vector): Vector => {
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
};
const cross = (a: Vector, b: Vector): Vector => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Up from the calendar, over the text and out through the left. */
function flightAt(t: number, room: Room): Vector {
  const path: Vector[] = [
    [0, 0, 0],
    [0.25, room.top * 0.7, 0.35],
    [room.left * 0.6, room.top * 0.95, 0.6],
    [room.left - 1.2, room.bottom * 0.55, 0.8],
  ];
  const u = 1 - t;
  const weights = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return [0, 1, 2].map((axis) => path.reduce((sum, point, i) => sum + point[axis] * weights[i], 0)) as Vector;
}

/** Folds itself into a plane and flies away. */
export const plane: PaperMotion = {
  mesh: MESH,
  seconds: 3.6,
  place(progress, room, out) {
    const body = smooth(during(progress, 0.31, 0.41)) * 1.32;
    const wings = smooth(during(progress, 0.39, 0.47)) * 1.22;
    const flying = during(progress, 0.46, 1);
    const t = flying * flying * (1.5 - 0.5 * flying);
    const size = mix(1, 0.72, smooth(during(progress, 0.3, 0.6)));
    const lift = smooth(during(progress, 0, 0.1)) * 0.1;

    const position = flightAt(t, room);
    const ahead = flightAt(t + 0.01, room);
    const course = normalized([ahead[0] - position[0], ahead[1] - position[1], ahead[2] - position[2]]);
    // It folds against the wall, nose up, and only then follows its course.
    const steering = smooth(during(flying, 0, 0.2));
    const forward = normalized([course[0] * steering, mix(1, course[1], steering), course[2] * steering]);
    const bank = Math.sin(flying * Math.PI * 2) * 0.5 - flying * 0.35;
    const right = normalized(cross(forward, [Math.sin(bank), 0, Math.cos(bank)]));
    const up = cross(right, forward);

    MESH.folds.forEach((folds, i) => {
      let point: Vector = [MESH.flat[i * 2], MESH.flat[i * 2 + 1], 0];
      for (const index of folds) {
        const { start, end } = CREASES[index];
        const done = smooth(during(progress, start, end));
        point = foldOver(point, CREASES[index], SIDES[index], Math.PI * done);
        // Each layer rests on the one below.
        point[2] += 0.004 * done;
      }
      const reach = Math.abs(point[0]);
      const inKeel = Math.min(reach, KEEL);
      const inWing = reach - inKeel;
      const open = body - wings;
      const x = MESH.halves[i] * (inKeel * Math.cos(body) + inWing * Math.cos(open) - point[2] * Math.sin(open));
      const z = inKeel * Math.sin(body) - KEEL * Math.sin(body) * (body / 1.32) + inWing * Math.sin(open) + point[2] * Math.cos(open);
      const y = point[1];
      for (let axis = 0; axis < 3; axis++) {
        out[i * 3 + axis] = position[axis] + (right[axis] * x + forward[axis] * y + up[axis] * z) * size;
      }
      out[i * 3 + 2] += lift;
    });
  },
};
