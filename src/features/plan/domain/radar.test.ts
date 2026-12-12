import { describe, expect, it } from "vitest";
import type { Objetivo } from "@/features/state/domain/types";
import { areaProgress } from "./radar";

const o = (variable: string, estado: string) => ({ variable, estado }) as Objetivo;

describe("areaProgress", () => {
  it("gives each area in use its share of objectives done, in the order of the options", () => {
    expect(
      areaProgress(
        [o("Inglés", "Hecho"), o("Mejora continua", "En curso"), o("Mejora continua", "Hecho"), o("Inglés", "Hecho")],
        ["Mejora continua", "Postulaciones (directas, LinkedIn, plataformas)", "Inglés"],
      ),
    ).toEqual([
      { name: "Mejora continua", done: 1, total: 2, pct: 50 },
      { name: "Inglés", done: 2, total: 2, pct: 100 },
    ]);
  });

  it("leaves out discarded objectives and those with no area, and keeps areas no longer offered at the end", () => {
    expect(areaProgress([o("", "Hecho"), o("Inglés", "Descartado"), o("Red vieja", "Pendiente")], ["Inglés"])).toEqual([
      { name: "Red vieja", done: 0, total: 1, pct: 0 },
    ]);
  });
});
