/**
 * Paper as geometry. A sheet is 1 wide and `SHEET_HEIGHT` tall, with its centre at the origin: x to the right, y up and
 * z towards whoever is looking.
 */
export const SHEET_HEIGHT = 1.32;

export interface SheetMesh {
  /** x, y of each vertex on the flat sheet. */
  flat: Float32Array;
  triangles: Uint16Array;
  /** Flat facets, like folded or crumpled paper, instead of a smooth bend. */
  faceted: boolean;
}

/** Edges of the screen and other places, in the measures of the sheet. */
export interface Room {
  left: number;
  right: number;
  top: number;
  bottom: number;
  /** Where the frog has its mouth. */
  mouth: readonly [number, number];
}

/** A way for a sheet to leave the calendar. */
export interface PaperMotion {
  mesh: SheetMesh;
  seconds: number;
  /** Writes x, y, z of each vertex. `progress` goes from 0, flat and in its place, to 1, out of sight. */
  place(progress: number, room: Room, out: Float32Array): void;
}

/** Deterministic noise: the same sheet always crumples the same way. */
export function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** A grid over the sheet. `jitter` moves the inner vertices, so that the facets do not look like a grid. */
export function gridMesh(columns: number, rows: number, options: { faceted?: boolean; jitter?: number } = {}): SheetMesh {
  const { faceted = false, jitter = 0 } = options;
  const random = seededRandom(71);
  const flat = new Float32Array((columns + 1) * (rows + 1) * 2);
  const triangles = new Uint16Array(columns * rows * 6);
  let v = 0;
  let t = 0;
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      const movesX = column > 0 && column < columns ? (random() - 0.5) * jitter : 0;
      const movesY = row > 0 && row < rows ? (random() - 0.5) * jitter : 0;
      flat[v++] = (column + movesX) / columns - 0.5;
      flat[v++] = ((row + movesY) / rows - 0.5) * SHEET_HEIGHT;
      if (column === columns || row === rows) continue;
      const a = row * (columns + 1) + column;
      const b = a + columns + 1;
      const diagonal = (row + column) % 2 === 0;
      triangles.set(diagonal ? [a, a + 1, b + 1, a, b + 1, b] : [a, a + 1, b, a + 1, b + 1, b], t);
      t += 6;
    }
  }
  return { flat, triangles, faceted };
}

/** Progress of one part of a movement, from 0 to 1. */
export const during = (progress: number, start: number, end: number): number =>
  Math.min(1, Math.max(0, (progress - start) / (end - start)));
