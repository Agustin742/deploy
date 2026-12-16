import { describe, expect, it } from "vitest";
import { NEVER } from "@/features/reminders/domain/answers";
import type { Application, MatchSuccess } from "@/features/state/domain/types";
import { newApp } from "./applications";
import { missingSkills, nextStep, PREP, prepLeft } from "./next-step";

const TODAY = "2026-12-16";
const app = (over: Partial<Application>) => newApp({ id: "a", empresa: "Acme", ...over }, TODAY);
const match = { pct: 72, hardX: ["Kubernetes", "Go"], softX: ["Liderazgo"] } as MatchSuccess;

describe("nextStep", () => {
  it("asks for the job description first, then whether they applied", () => {
    expect(nextStep(app({ estado: "Por postular" }), TODAY)).toEqual({ kind: "checkMatch" });
    expect(nextStep(app({ estado: "Por postular", jd: "Buscamos…" }), TODAY)).toEqual({ kind: "apply" });
  });

  it.each([
    ["Postulado", "reply"],
    ["En revisión", "schedule"],
    ["Prueba técnica", "test"],
    ["Oferta", "offer"],
    ["Rechazado", "learn"],
    ["Sin respuesta", "writeAgain"],
  ])("maps %s to %s", (estado, kind) => {
    expect(nextStep(app({ estado }), TODAY)).toEqual({ kind });
  });

  it("stops asking about an offer once it was accepted or declined", () => {
    expect(nextStep(app({ estado: "Oferta", recordarDesde: NEVER }), TODAY)).toEqual({ kind: "decided" });
  });

  describe("in Entrevista", () => {
    const interviews = (...entrevistas: Application["entrevistas"]) => app({ estado: "Entrevista", entrevistas });

    it("asks for the date when there is no interview", () => {
      expect(nextStep(interviews(), TODAY)).toEqual({ kind: "when" });
    });

    it("prepares the closest upcoming one, today included, with the first open question", () => {
      const a = interviews({ id: "far", fecha: "2026-12-20" }, { id: "near", fecha: TODAY });
      a.pre = { quien: { ok: true, txt: "Martín" } };
      expect(nextStep(a, TODAY)).toEqual({ kind: "prepare", interviewId: "near", fecha: TODAY, question: PREP[1] });
    });

    it("has no open question when everything is known", () => {
      const a = interviews({ id: "i", fecha: "2026-12-18" });
      a.pre = Object.fromEntries(PREP.map((q) => [q.key, { ok: true }]));
      expect(nextStep(a, TODAY)).toMatchObject({ kind: "prepare", question: null });
    });

    it("asks how a past one went until it has notes, then asks for the next date", () => {
      expect(nextStep(interviews({ id: "i", fecha: "2026-12-10" }), TODAY)).toEqual({ kind: "howWasIt", interviewId: "i" });
      expect(nextStep(interviews({ id: "i", fecha: "2026-12-10", feedback: "Bien" }), TODAY)).toEqual({ kind: "when" });
    });
  });
});

describe("prepLeft", () => {
  it("counts an old checkbox without text, and a text without the checkbox, as known", () => {
    expect(prepLeft(app({}))).toBe(8);
    expect(prepLeft(app({ pre: { quien: { ok: true }, formato: { txt: "Meet" }, etapas: { ok: false, txt: " " } } }))).toBe(6);
  });
});

describe("missingSkills", () => {
  it("names the technical ones first, and nothing without a match", () => {
    expect(missingSkills(match)).toEqual(["Kubernetes", "Go", "Liderazgo"]);
    expect(missingSkills(null)).toEqual([]);
  });
});
