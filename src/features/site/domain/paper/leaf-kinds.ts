import { crumple } from "./crumple";
import { plane } from "./plane";
import type { PaperMotion } from "./sheet";
import { swallow } from "./swallow";
import { tear } from "./tear";

/** Each kind of leaf has its own paper, its own wall and its own way to leave. */
export type LeafKind = "classic" | "airmail" | "squared" | "frog";

export const LEAF_MOTIONS: Record<LeafKind, PaperMotion> = { classic: tear, airmail: plane, squared: crumple, frog: swallow };

const IN_TURN: readonly LeafKind[] = ["classic", "airmail", "squared"];

/** The last leaf is always for the frog; the others take turns. */
export const leafKinds = (count: number): LeafKind[] =>
  Array.from({ length: count }, (_, i) => (i === count - 1 ? "frog" : IN_TURN[i % IN_TURN.length]));
