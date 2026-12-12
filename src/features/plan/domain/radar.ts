import type { Objetivo } from "@/features/state/domain/types";

/** One axis of the SMART radar: an area with objectives in the period and the share of them done. */
export interface AreaProgress {
  name: string;
  done: number;
  total: number;
  pct: number;
}

/**
 * The areas the person is working on in the period, in the order of `areas` (areas no longer offered go
 * last). Discarded objectives and objectives with no area do not count.
 */
export function areaProgress(objectives: Pick<Objetivo, "variable" | "estado">[], areas: string[]): AreaProgress[] {
  const counted = objectives.filter((x) => x.variable && x.estado !== "Descartado");
  const names = [...new Set(counted.map((x) => x.variable))].sort((a, b) => rank(areas, a) - rank(areas, b));
  return names.map((name) => {
    const mine = counted.filter((x) => x.variable === name);
    const done = mine.filter((x) => x.estado === "Hecho").length;
    return { name, done, total: mine.length, pct: Math.round((done / mine.length) * 100) };
  });
}

const rank = (areas: string[], name: string) => (areas.includes(name) ? areas.indexOf(name) : areas.length);
