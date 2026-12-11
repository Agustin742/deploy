import { describe, expect, it } from "vitest";
import { blank } from "@/features/state/domain/state";
import type { Profile } from "@/features/state/domain/types";
import { cvPdfFile } from "./cv-pdf";

const profile = (patch: Partial<Profile>): Profile => ({ ...blank().profile, ...patch });

describe("cvPdfFile", () => {
  it("puts the name and headline on top, then the CV lines in order", () => {
    const { blocks } = cvPdfFile(
      profile({ name: "Ana Pérez", headline: "Frontend Developer", cv: "Ana Pérez\nFrontend Developer\nTrabajo con React y TypeScript." }),
      "2026-12-11",
    );
    expect(blocks).toEqual([
      { kind: "name", text: "Ana Pérez" },
      { kind: "headline", text: "Frontend Developer" },
      { kind: "gap" },
      { kind: "text", text: "Trabajo con React y TypeScript." },
    ]);
  });

  it("marks short uppercase lines and short lines ending in a colon as section headings", () => {
    const { blocks } = cvPdfFile(profile({ cv: "EXPERIENCIA\nAcme, 2020-2024\nEducación:\nUBA" }), "2026-12-11");
    expect(blocks).toEqual([
      { kind: "heading", text: "EXPERIENCIA" },
      { kind: "text", text: "Acme, 2020-2024" },
      { kind: "heading", text: "Educación:" },
      { kind: "text", text: "UBA" },
    ]);
  });

  it("keeps one gap for each run of blank lines and trims the edges", () => {
    const { blocks } = cvPdfFile(profile({ cv: "\n\n  Uno  \n\n\n\nDos\n\n" }), "2026-12-11");
    expect(blocks).toEqual([{ kind: "text", text: "Uno" }, { kind: "gap" }, { kind: "text", text: "Dos" }]);
  });

  it("names the file after the person, or after the date when there is no name", () => {
    expect(cvPdfFile(profile({ name: "Ana Pérez Núñez", cv: "x" }), "2026-12-11").filename).toBe("cv-ana-perez-nunez.pdf");
    expect(cvPdfFile(profile({ cv: "x" }), "2026-12-11").filename).toBe("cv-2026-12-11.pdf");
  });
});
