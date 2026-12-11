import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import type { CvBlock } from "../domain/cv-pdf";
import { renderCvPdf } from "./render-cv-pdf";

const head = (bytes: Uint8Array) => new TextDecoder().decode(bytes.slice(0, 5));

describe("renderCvPdf", () => {
  it("writes a PDF with the CV blocks, Spanish characters included", async () => {
    const blocks: CvBlock[] = [
      { kind: "name", text: "Ana Pérez Núñez" },
      { kind: "headline", text: "Diseñadora UX · Señority" },
      { kind: "gap" },
      { kind: "heading", text: "EXPERIENCIA" },
      { kind: "text", text: "• Lideré la migración a React." },
    ];
    const bytes = await renderCvPdf(blocks);
    expect(head(bytes)).toBe("%PDF-");
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(1);
    expect(doc.getTitle()).toBe("Ana Pérez Núñez");
  });

  it("keeps the text selectable and in reading order, so an ATS can read it", async () => {
    const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const bytes = await renderCvPdf([
      { kind: "name", text: "Ana Pérez" },
      { kind: "heading", text: "EXPERIENCIA" },
      { kind: "text", text: "Diseñé el sistema de pagos." },
    ]);
    const pdf = await getDocument({ data: bytes.slice(), verbosity: 0 }).promise;
    const content = await (await pdf.getPage(1)).getTextContent();
    const text = content.items.flatMap((i) => ("str" in i && i.str ? [i.str] : [])).join("\n");
    expect(text).toBe("Ana Pérez\nEXPERIENCIA\nDiseñé el sistema de pagos.");
  });

  it("drops characters the standard font cannot draw instead of failing", async () => {
    const bytes = await renderCvPdf([{ kind: "text", text: "Me encanta 🚀 aprender → siempre ✓" }]);
    expect(head(bytes)).toBe("%PDF-");
  });

  it("wraps long lines and continues on a new page when one fills up", async () => {
    const long = "Responsable de proyectos de software con equipos distribuidos y entregas semanales. ".repeat(4);
    const blocks: CvBlock[] = Array.from({ length: 60 }, () => ({ kind: "text" as const, text: long }));
    const doc = await PDFDocument.load(await renderCvPdf(blocks));
    expect(doc.getPageCount()).toBeGreaterThan(1);
  });
});
