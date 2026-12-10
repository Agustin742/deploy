import { describe, expect, it } from "vitest";
import { NOTE_MAX_LENGTH, validateNote } from "./note";
import { HELP_LABEL_MAX, validateHelpRequest } from "./help";

describe("validateHelpRequest", () => {
  it("writes what the member needs help with, naming the company and the role", () => {
    expect(validateHelpRequest("test", "Globant", "Frontend Dev", "")).toBe("Pidió ayuda con la prueba técnica de Globant (Frontend Dev).");
    expect(validateHelpRequest("offer", "Globant", "Frontend Dev", "")).toBe("Pidió ayuda para negociar la oferta de Globant (Frontend Dev).");
    expect(validateHelpRequest("interview", "Globant", "Frontend Dev", "")).toBe(
      "Le fue mal en la entrevista con Globant (Frontend Dev) y quiere preparar la próxima.",
    );
  });

  it("adds the member's own words after the request", () => {
    expect(validateHelpRequest("interview", "Globant", "", "  Me trabé con SQL ")).toBe(
      "Le fue mal en la entrevista con Globant y quiere preparar la próxima.\n\nEn sus palabras: Me trabé con SQL",
    );
  });

  it("falls back to the role, then to a plain phrase, when names are missing", () => {
    expect(validateHelpRequest("test", "", "Frontend Dev", "")).toBe("Pidió ayuda con la prueba técnica de Frontend Dev.");
    expect(validateHelpRequest("offer", " ", "", "")).toBe("Pidió ayuda para negociar la oferta de una postulación.");
  });

  it("cuts long names so a request stays one readable line", () => {
    const body = validateHelpRequest("test", "x".repeat(500), "", "");
    expect(body).toBe(`Pidió ayuda con la prueba técnica de ${"x".repeat(HELP_LABEL_MAX)}.`);
  });

  it("rejects an unknown topic, values that are not text and a note that is too long", () => {
    expect(validateHelpRequest("salary", "Globant", "", "")).toBe("invalid");
    expect(validateHelpRequest("test", 3, "", "")).toBe("invalid");
    expect(validateHelpRequest("test", "Globant", "", null)).toBe("invalid");
    expect(validateHelpRequest("interview", "Globant", "", "x".repeat(NOTE_MAX_LENGTH + 1))).toBe("invalid");
  });

  it("accepts a note right at the limit", () => {
    expect(validateHelpRequest("interview", "Globant", "", "x".repeat(NOTE_MAX_LENGTH))).toContain("En sus palabras: ");
  });

  it("is never a kind the staff can write", () => {
    expect(validateNote("Hola", "help")).toBe("invalid_kind");
  });
});
