import { describe, expect, it } from "vitest";
import { checkContact, checkNote, endsAt, offerFrom, sortNotes, splitLinks, type NoteKind } from "./board";

const NOW = new Date("2026-12-22T15:00:00Z");
const DAY = 86_400_000;
const daysAgo = (n: number) => new Date(NOW.getTime() - n * DAY);
const later = new Date(NOW.getTime() + 2 * DAY);

describe("endsAt", () => {
  it("takes each kind off after its own time, and what has a date when it passes", () => {
    const days = (kind: NoteKind, at: Date | null = null) => (endsAt(kind, NOW, at).getTime() - NOW.getTime()) / DAY;
    expect([days("ayuda"), days("logro"), days("dato"), days("cartel")]).toEqual([14, 30, 60, 7]);
    expect([days("plan", later), days("cartel", later)]).toEqual([2, 2]);
  });
});

describe("sortNotes", () => {
  const note = (id: number, kind: NoteKind, age: number, answers = 0, mine = false) => ({ id, kind, createdAt: daysAgo(age), answers, mine });

  it("puts the two oldest unanswered help notes first and the rest from newest to oldest, never by cheers", () => {
    const list = [note(1, "ayuda", 5), note(2, "logro", 1, 40), note(3, "ayuda", 9), note(4, "dato", 0), note(5, "ayuda", 2), note(6, "ayuda", 10, 1)];
    expect(sortNotes(list).map((n) => n.id)).toEqual([3, 1, 4, 2, 5, 6]);
  });

  it("does not put the person's own help note first for them", () => {
    expect(sortNotes([note(1, "ayuda", 5, 0, true), note(2, "dato", 1)]).map((n) => n.id)).toEqual([2, 1]);
  });
});

describe("checkNote", () => {
  const input = (patch: object) => ({ kind: "logro", text: "Me llamaron", ...patch });

  it("cleans the text and keeps only what the kind uses", () => {
    expect(checkNote(input({ text: "  Me \n llamaron ", hint: "x", contact: "x@y.com", at: later.toISOString() }), NOW)).toEqual({
      kind: "logro", text: "Me llamaron", hint: "", join: false, contact: "", happensAt: null,
    });
  });

  it("refuses an empty or long text and an unknown kind", () => {
    for (const bad of [null, input({ text: " " }), input({ text: "a".repeat(161) }), input({ kind: "otro" }), input({ text: 4 })]) expect(checkNote(bad, NOW)).toBeNull();
  });

  it("asks a plan, and a poster to join, for a date to come within a year", () => {
    for (const kind of [{ kind: "plan" }, { kind: "cartel", join: true }]) {
      expect(checkNote(input({ ...kind, at: later.toISOString() }), NOW)?.happensAt).toEqual(later);
      for (const at of [null, "", "mañana", daysAgo(1).toISOString(), new Date(NOW.getTime() + 400 * DAY).toISOString()]) expect(checkNote(input({ ...kind, at }), NOW)).toBeNull();
    }
  });

  it("keeps the question of a poster, and no date when it is to be answered", () => {
    expect(checkNote(input({ kind: "cartel", hint: " ¿Y vos? ", at: later.toISOString() }), NOW)).toMatchObject({ hint: "¿Y vos?", join: false, happensAt: null });
  });

  it("asks a help note for a contact", () => {
    expect(checkNote(input({ kind: "ayuda" }), NOW)).toBeNull();
    expect(checkNote(input({ kind: "ayuda", contact: "Ana@Example.com" }), NOW)?.contact).toBe("ana@example.com");
  });
});

describe("checkContact", () => {
  it("takes a LinkedIn or an email and nothing else", () => {
    expect(checkContact("linkedin.com/in/ana")).toBe("https://linkedin.com/in/ana");
    expect(checkContact(" ana@example.com ")).toBe("ana@example.com");
    for (const bad of ["", "ana", "https://example.com", "javascript:alert(1)", "https://linkedin.com.evil.io/in/ana", 3, `${"a".repeat(300)}@example.com`]) expect(checkContact(bad)).toBeNull();
  });
});

describe("checkContact against disguised links", () => {
  it("refuses an address that is really a link, carries mail parameters, or grows past the column once encoded", () => {
    for (const bad of ["https://evil.example/login@a.com", "victim@a.com?body=x.y", "a@b.com&cc=c@d.com", "javascript:x@a.com", `linkedin.com/in/${"ñ".repeat(100)}`]) expect(checkContact(bad)).toBeNull();
    for (const good of ["ana.perez+cv@mail.example.com", "o'neil_1@example.com"]) expect(checkContact(good)).toBe(good);
  });
});

describe("offerFrom", () => {
  const app = (id: string, estado: string, estadoDesde: string) => ({ id, estado, estadoDesde });

  it("offers the latest interview or offer of the last two weeks, once each", () => {
    const apps = [app("a", "Entrevista", "2026-12-18"), app("b", "Oferta", "2026-12-20"), app("c", "Entrevista", "2026-11-01"), app("d", "Postulado", "2026-12-21"), app("e", "Entrevista", "")];
    expect(offerFrom(apps, [], "2026-12-22")).toEqual({ key: "b:Oferta", text: "Me llegó una oferta" });
    expect(offerFrom(apps, ["b:Oferta"], "2026-12-22")).toEqual({ key: "a:Entrevista", text: "Conseguí una entrevista" });
    expect(offerFrom(apps, ["b:Oferta", "a:Entrevista"], "2026-12-22")).toBeNull();
  });
});

describe("splitLinks", () => {
  it("turns web addresses into links and leaves the rest, emails included, as text", () => {
    expect(splitLinks("Mirá sqlbolt.com. Es gratis")).toEqual([
      { text: "Mirá ", href: null }, { text: "sqlbolt.com", href: "https://sqlbolt.com" }, { text: ". Es gratis", href: null },
    ]);
    expect(splitLinks("https://a.dev/x?y=1").map((p) => p.href)).toEqual(["https://a.dev/x?y=1"]);
    for (const plain of ["ana@example.com", "Listo.Vamos", "javascript:alert(1)", "me tomó 3.5 horas"]) expect(splitLinks(plain)).toEqual([{ text: plain, href: null }]);
  });
});
