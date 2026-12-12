import { describe, expect, it } from "vitest";
import type { Objetivo } from "@/features/state/domain/types";
import { addSuggestion, exampleFor, firstOpenStep, SMART_STEPS, smartDone } from "./smart";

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

  it("leave T dark on a new objective, even though its deadline is filled in", () => {
    expect(smartDone(objective({ plazo: "2026-12-13" }))).toEqual([false, false, false, false, false]);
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

describe("exampleFor", () => {
  it("gives an example objective that fits the area", () => {
    expect(exampleFor("Networking estratégico")).toBe("Escribirle a 3 personas que trabajan en empresas que me interesan");
    expect(exampleFor("Postulaciones (directas, LinkedIn, plataformas)")).toBe("Postularme a 5 ofertas que encajen con mi perfil");
  });

  it("uses the example the companion wrote for their own variable", () => {
    expect(exampleFor("Inglés", [{ name: "Inglés", example: "Practicar 20 minutos por día" }])).toBe("Practicar 20 minutos por día");
  });

  it("falls back to a general example for an own variable or no area", () => {
    expect(exampleFor("Inglés")).toBe("Algo concreto que dependa de vos, con una cantidad");
    expect(exampleFor("")).toBe("Algo concreto que dependa de vos, con una cantidad");
  });
});
