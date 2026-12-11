import type { CvBlock } from "../domain/cv-pdf";

/** A4 in points, with 2 cm margins. */
const PAGE = { width: 595.28, height: 841.89, margin: 56.7 };

const STYLE: Record<Exclude<CvBlock["kind"], "gap">, { size: number; bold: boolean; before: number }> = {
  name: { size: 20, bold: true, before: 0 },
  headline: { size: 12, bold: false, before: 4 },
  heading: { size: 12, bold: true, before: 10 },
  text: { size: 10.5, bold: false, before: 0 },
};

const LINE_HEIGHT = 1.35;
const GAP = 8;

/**
 * Draws the CV as a plain one-column PDF with selectable text in a standard font (Helvetica), which is
 * what applicant tracking systems (ATS) read best. pdf-lib is imported on demand: it only downloads
 * when someone asks for the PDF.
 */
export async function renderCvPdf(blocks: CvBlock[]): Promise<Uint8Array<ArrayBuffer>> {
  const { PDFDocument, StandardFonts } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  // Standard fonts only draw the WinAnsi set (Spanish included); anything else (emoji, arrows) is dropped.
  const drawable = new Set(regular.getCharacterSet());
  const clean = (text: string) =>
    Array.from(text.normalize("NFC"))
      .filter((ch) => drawable.has(ch.codePointAt(0)!))
      .join("")
      .replace(/\s+/g, " ")
      .trim();

  const name = blocks.find((b) => b.kind === "name");
  if (name && "text" in name) doc.setTitle(clean(name.text));

  const maxWidth = PAGE.width - PAGE.margin * 2;
  let page = doc.addPage([PAGE.width, PAGE.height]);
  let y = PAGE.height - PAGE.margin;

  const newLineAt = (height: number) => {
    if (y - height < PAGE.margin) {
      page = doc.addPage([PAGE.width, PAGE.height]);
      y = PAGE.height - PAGE.margin;
    }
    y -= height;
  };

  for (const block of blocks) {
    if (block.kind === "gap") {
      y -= GAP;
      continue;
    }
    const style = STYLE[block.kind];
    const font = style.bold ? bold : regular;
    const text = clean(block.text);
    if (!text) continue;
    y -= style.before;

    // Word wrap; a single word wider than the line is cut by characters.
    const lines: string[] = [];
    let current = "";
    for (const word of text.split(" ")) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, style.size) <= maxWidth) {
        current = candidate;
        continue;
      }
      if (current) lines.push(current);
      current = word;
      while (font.widthOfTextAtSize(current, style.size) > maxWidth) {
        let cut = current.length - 1;
        while (cut > 1 && font.widthOfTextAtSize(current.slice(0, cut), style.size) > maxWidth) cut--;
        lines.push(current.slice(0, cut));
        current = current.slice(cut);
      }
    }
    if (current) lines.push(current);

    for (const line of lines) {
      newLineAt(style.size * LINE_HEIGHT);
      page.drawText(line, { x: PAGE.margin, y, size: style.size, font });
    }
  }

  // Copied so the bytes sit on a plain ArrayBuffer, which is what Blob accepts.
  return new Uint8Array(await doc.save());
}
