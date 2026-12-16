import { describe, expect, it } from "vitest";
import { checkProfile, searchWords } from "./member-profile";

const ok = { name: "Ana Pérez", what: "QA" };

describe("checkProfile", () => {
  it("needs only the name and the occupation", () => {
    expect(checkProfile(ok)).toMatchObject({ fields: { ...ok, help: "", linkedin: "" }, issues: {} });
    expect(checkProfile({ name: "  ", what: 3 }).issues).toEqual({ name: "missing", what: "missing" });
    expect(checkProfile(null).issues).toEqual({ name: "missing", what: "missing" });
  });

  it("puts every text on one line except the one about the person", () => {
    const { fields } = checkProfile({ ...ok, help: " SQL\n y  datos ", about: " Hola.\r\n\r\n\r\nChau. " });
    expect(fields).toMatchObject({ help: "SQL y datos", about: "Hola.\n\nChau." });
  });

  it("accepts links without https:// and stores them complete", () => {
    expect(checkProfile({ ...ok, linkedin: "www.linkedin.com/in/ana", portfolio: "ana.dev" })).toMatchObject({
      fields: { linkedin: "https://www.linkedin.com/in/ana", portfolio: "https://ana.dev/" },
      issues: {},
    });
  });

  it.each(["javascript:alert(1)", "data:text/html,x", "ana", "https://linkedin.com@evil.com/", "no es un link"])("refuses %s as a link", (link) => {
    expect(checkProfile({ ...ok, portfolio: link }).issues).toEqual({ portfolio: "invalid" });
  });

  it.each(["https://evil.com/linkedin.com", "https://notlinkedin.com/in/ana"])("refuses %s as a LinkedIn", (link) => {
    expect(checkProfile({ ...ok, linkedin: link }).issues).toEqual({ linkedin: "invalid" });
  });

  it("limits the length", () => {
    expect(checkProfile({ ...ok, help: "a".repeat(201) }).issues).toEqual({ help: "long" });
  });
});

it("searches by words, with a limit", () => {
  expect(searchWords("  react   lima ")).toEqual(["react", "lima"]);
  expect(searchWords("a b c d e f g")).toHaveLength(5);
  expect(searchWords(undefined)).toEqual([]);
});
