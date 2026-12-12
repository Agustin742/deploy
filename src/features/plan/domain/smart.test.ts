import { describe, expect, it } from "vitest";
import type { Objetivo } from "@/features/state/domain/types";
import { addSuggestion, firstOpenStep, indicatorSuggestions, SMART_STEPS, smartDone } from "./smart";

const objective = (patch: Partial<Objetivo> = {}) =>
  ({ objetivo: "", valor: "", adapt: "", recursos: "", plazo: "", ...patch }) as Objetivo;

describe("SMART steps", () => {
  it("follow the program's SMART: specific, meaningful, adaptive, realistic, time-bound", () => {
    expect(SMART_STEPS.map((s) => [s.letter, s.name])).toEqual([
      ["S", "Específico"],
      ["M", "Con sentido"],
      ["A", "Adaptativo"],
      ["R", "Realista"],
      ["T", "Plazo"],
    ]);
  });

  it("light a letter when its clause is written", () => {
    expect(smartDone(objective({ objetivo: "Postular a 5", recursos: "  ", plazo: "2026-12-13" }))).toEqual([true, false, false, false, true]);
  });

  it("open on the first clause still empty, or on S when all are written", () => {
    expect(firstOpenStep(objective({ objetivo: "Postular a 5", plazo: "2026-12-13" }))).toBe(1);
    expect(firstOpenStep(objective({ objetivo: "a", valor: "b", adapt: "c", recursos: "d", plazo: "e" }))).toBe(0);
  });
});

describe("addSuggestion", () => {
  it("fills an empty clause, appends to a written one and never repeats", () => {
    expect(addSuggestion("", "Crecer y aprender")).toBe("Crecer y aprender");
    expect(addSuggestion("Autonomía", "Crecer y aprender")).toBe("Autonomía; Crecer y aprender");
    expect(addSuggestion("Autonomía; Crecer y aprender", "Crecer y aprender")).toBe("Autonomía; Crecer y aprender");
  });
});

describe("indicatorSuggestions", () => {
  it("offers the variable's activity and result indicators", () => {
    expect(indicatorSuggestions("Mejora continua")).toEqual([
      { label: "Objetivos de esta área en curso o cumplidos", tipo: "Actividad" },
      { label: "Objetivos de esta área cumplidos", tipo: "Resultado" },
    ]);
  });

  it("offers nothing for a companion's own variable or no area", () => {
    expect(indicatorSuggestions("Inglés")).toEqual([]);
    expect(indicatorSuggestions("")).toEqual([]);
  });
});
