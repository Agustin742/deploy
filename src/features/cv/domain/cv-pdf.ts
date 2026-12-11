import type { Profile } from "@/features/state/domain/types";

/**
 * One piece of the printable CV. The PDF stays a single column of real text, with no tables, images or
 * columns, so applicant tracking systems (ATS) read it in order.
 */
export type CvBlock = { kind: "name" | "headline" | "heading" | "text"; text: string } | { kind: "gap" };

export interface CvPdfFile {
  filename: string;
  blocks: CvBlock[];
}

/** Lines this short or shorter can be section headings ("EXPERIENCIA", "Educación:"). */
const HEADING_MAX = 40;

/** Uppercase lines need this many letters to be a heading, so acronyms like "UBA" or "AWS" stay text. */
const MIN_HEADING_LETTERS = 4;

const isHeading = (line: string) => {
  if (line.length > HEADING_MAX) return false;
  if (line.endsWith(":")) return true;
  const letters = line.replace(/[^\p{L}]/gu, "");
  return letters.length >= MIN_HEADING_LETTERS && letters === letters.toUpperCase() && letters !== letters.toLowerCase();
};

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

const slug = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** The content of the CV PDF: name and headline on top, then the CV text line by line. */
export function cvPdfFile(profile: Profile, today: string): CvPdfFile {
  const name = profile.name.trim();
  const headline = profile.headline.trim();
  const lines = profile.cv.split(/\r?\n/).map((l) => l.trim());

  // The name and headline usually open the pasted CV too: they are already on top, so skip them.
  let start = 0;
  while (start < lines.length && (!lines[start] || (name && same(lines[start], name)) || (headline && same(lines[start], headline)))) start++;

  const body: CvBlock[] = [];
  for (const line of lines.slice(start)) {
    if (!line) {
      if (body.length && body[body.length - 1].kind !== "gap") body.push({ kind: "gap" });
    } else {
      body.push({ kind: isHeading(line) ? "heading" : "text", text: line });
    }
  }
  while (body.length && body[body.length - 1].kind === "gap") body.pop();

  const top: CvBlock[] = [];
  if (name) top.push({ kind: "name", text: name });
  if (headline) top.push({ kind: "headline", text: headline });
  if (top.length && body.length) top.push({ kind: "gap" });

  return { filename: `cv-${slug(name) || today}.pdf`, blocks: [...top, ...body] };
}
