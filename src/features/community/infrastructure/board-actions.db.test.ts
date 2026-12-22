import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createDb, type DbHandle } from "@/shared/db/client";
import * as schema from "@/shared/db/schema";
import { testDatabaseUrl, truncateAllTables } from "@/shared/db/testing/test-db";

const database = vi.hoisted(() => ({ current: null as unknown }));
const who = vi.hoisted(() => ({ current: { state: "anonymous" } as unknown }));
vi.mock("@/features/auth/infrastructure/session", () => ({ getAccess: async () => who.current }));
vi.mock("@/features/access/infrastructure/owner-env", () => ({ readOwnerEmails: () => ["fran@example.com"] }));
vi.mock("@/shared/db/get-db", () => ({ getDb: () => database.current }));

import type { BoardView, NoteView } from "../domain/board";
import {
  answerNote, loadBoard, loadPastNotes, markNewsSeen, pinNote, pinOffer, removeAnswer, removeNote, skipOffer, solveNote, withdrawAnswer, type BoardResult,
} from "./board-actions";
import { pendingHands } from "./board-repository";
import { hideProfile, publishProfile } from "./community-repository";

const ROLES: Record<string, string> = { fran: "owner", adan: "admin" };
const as = (id: string | null) => {
  who.current = id ? { state: "allowed", role: ROLES[id] ?? "member", session: { user: { id } } } : { state: "anonymous" };
};
const board = (result: BoardResult): BoardView => {
  if (!result.ok) throw new Error(result.error);
  return result.board;
};
const tomorrow = () => new Date(Date.now() + 86_400_000).toISOString();
const HELP = { kind: "ayuda", text: "¿Cómo pregunto el sueldo?", contact: "linkedin.com/in/ana" };

describe("board actions", () => {
  let handle: DbHandle;
  const db = () => handle.db;
  const see = async (id: string, pages = 1) => {
    as(id);
    return board(await loadBoard(pages));
  };
  const all = (b: BoardView): NoteView[] => [...b.posters, ...b.notes];
  const pin = async (id: string, input: object) => {
    as(id);
    const before = new Set(all(board(await loadBoard(9))).map((n) => n.id));
    return all(board(await pinNote(input, 9))).find((n) => !before.has(n.id))!;
  };
  const noteFor = async (id: string, noteId: number) => all(await see(id, 9)).find((n) => n.id === noteId);

  beforeAll(async () => {
    handle = createDb(testDatabaseUrl());
    database.current = handle.db;
    await truncateAllTables(db());
  });
  afterAll(async () => {
    await handle.close();
  });
  beforeEach(async () => {
    as(null);
    // Everything here hangs from the person: far quicker than emptying every table before each test.
    await db().delete(schema.user);
    await db().delete(schema.allowedEmails);
    const at = new Date("2026-11-01T10:00:00Z");
    const ids = ["fran", "adan", "ana", "beto", "caro"];
    await db().insert(schema.user).values(ids.map((id) => ({ id: `${id}`, name: id, email: `${id}@example.com`, emailVerified: true, createdAt: at, updatedAt: at })));
    await db().insert(schema.allowedEmails).values(ids.slice(1).map((id) => ({ email: `${id}@example.com`, role: ROLES[id] ?? "member" })) as never);
    const fields = { what: "QA", city: "", help: "", seeks: "", about: "", linkedin: "", portfolio: "" };
    for (const id of ids) await publishProfile(db(), id, { ...fields, name: id }, undefined);
  });

  it("refuses everything without a session or after losing access", async () => {
    const note = await pin("ana", { kind: "logro", text: "Hola" });
    for (const state of ["anonymous", "denied"]) {
      who.current = { state };
      const results = await Promise.all([
        loadBoard(1), pinNote({ kind: "logro", text: "x" }, 1), answerNote(note.id, "", 1), withdrawAnswer(note.id, 1), removeNote(note.id, 1),
        solveNote(note.id, 1), removeAnswer(note.id, 1, 1), markNewsSeen(tomorrow(), 1), pinOffer("a:Oferta", 1), skipOffer("a:Oferta", 1), loadPastNotes(1),
      ]);
      for (const result of results) expect(result).toEqual({ ok: false, error: "unauthorized" });
    }
  });

  it("asks for a published profile to pin and to answer, but lets anyone with an account look", async () => {
    const note = await pin("ana", { kind: "logro", text: "Me llamaron" });
    await hideProfile(db(), "beto");
    expect(await noteFor("beto", note.id)).toMatchObject({ text: "Me llamaron", author: { name: "ana" }, mine: false, canRemove: false });
    expect(await pinNote({ kind: "logro", text: "x" }, 1)).toEqual({ ok: false, error: "no_profile" });
    expect(await answerNote(note.id, "", 1)).toEqual({ ok: false, error: "no_profile" });
  });

  it("never sends emails or account ids", async () => {
    const note = await pin("ana", { kind: "logro", text: "Hola" });
    as("beto");
    const result = await answerNote(note.id, "", 1);
    expect(result.ok).toBe(true);
    expect(JSON.stringify(result)).not.toMatch(/example\.com|userId/);
  });

  it("keeps the words of a hand between two people, and the contact for who gave it", async () => {
    const note = await pin("ana", HELP);
    as("beto");
    expect(await answerNote(note.id, "  ", 1)).toEqual({ ok: false, error: "invalid" });
    expect((await noteFor("beto", note.id))?.contact).toBe("");
    as("beto");
    expect(all(board(await answerNote(note.id, "Te cuento cómo lo hice", 1)))[0]).toMatchObject({
      answered: true, contact: "https://linkedin.com/in/ana", answers: [{ who: { name: "beto" }, text: "Te cuento cómo lo hice" }],
    });
    expect((await noteFor("ana", note.id))?.answers[0]?.text).toBe("Te cuento cómo lo hice");
    for (const other of ["caro", "adan", "fran"]) {
      const seen = await noteFor(other, note.id);
      expect(seen).toMatchObject({ contact: "", answers: [{ who: { name: "beto" }, text: "" }] });
      expect(JSON.stringify(await see(other))).not.toMatch(/Te cuento|linkedin\.com\/in\/ana/);
    }
    // Someone else helping reads the contact, never the other person's words.
    as("caro");
    await answerNote(note.id, "Yo también", 1);
    expect((await noteFor("caro", note.id))?.answers.map((a) => a.text)).toEqual(["Yo también", ""]);
    as("beto");
    await withdrawAnswer(note.id, 1);
    expect(await noteFor("beto", note.id)).toMatchObject({ answered: false, contact: "" });
  });

  it("counts one answer per person, never the author's own", async () => {
    const note = await pin("ana", { kind: "dato", text: "sqlbolt.com" });
    as("beto");
    await Promise.all([answerNote(note.id, "ignored", 1), answerNote(note.id, "", 1)]);
    expect((await noteFor("beto", note.id))?.answers).toMatchObject([{ text: "" }]);
    as("ana");
    expect(await answerNote(note.id, "", 1)).toEqual({ ok: false, error: "gone" });
  });

  it("signs the author up for their own plan, and they cannot leave it", async () => {
    const note = await pin("ana", { kind: "plan", text: "Practicar", at: tomorrow() });
    expect(note.answers.map((a) => a.who.name)).toEqual(["ana"]);
    as("ana");
    await withdrawAnswer(note.id, 1);
    expect((await noteFor("ana", note.id))?.answers).toHaveLength(1);
    expect((await see("ana")).news).toBeNull();
  });

  it("lets a member keep three notes at once, even asking twice at the same time, and the team any number", async () => {
    await pin("ana", { kind: "logro", text: "1" });
    await pin("ana", { kind: "logro", text: "2" });
    as("ana");
    const results = await Promise.all([pinNote({ kind: "logro", text: "3" }, 1), pinNote({ kind: "logro", text: "4" }, 1)]);
    expect(results.map((r) => (r.ok ? "ok" : r.error)).sort()).toEqual(["full", "ok"]);
    expect((await see("ana")).me.full).toBe(true);
    for (const text of ["1", "2", "3", "4"]) await pin("adan", { kind: "dato", text });
    expect((await see("adan")).me.full).toBe(false);
  });

  it("lets only the team write posters, one each, the new one in the place of the old", async () => {
    as("ana");
    expect(await pinNote({ kind: "cartel", text: "Hola" }, 1)).toEqual({ ok: false, error: "unauthorized" });
    await pin("adan", { kind: "cartel", text: "Primero" });
    await pin("fran", { kind: "cartel", text: "De Fran" });
    const last = await pin("adan", { kind: "cartel", text: "Segundo", hint: "¿Y vos?" });
    const seen = await see("ana");
    expect(seen.posters.map((n) => n.text)).toEqual(["Segundo", "De Fran"]);
    expect(seen.notes).toEqual([]);
    as("ana");
    await answerNote(last.id, "Yo también", 1);
    expect((await noteFor("beto", last.id))?.answers).toMatchObject([{ who: { name: "ana" }, text: "Yo también" }]);
  });

  it("lets each person take down their own note and the team any", async () => {
    const note = await pin("ana", { kind: "logro", text: "Hola" });
    as("beto");
    expect(await removeNote(note.id, 1)).toEqual({ ok: false, error: "gone" });
    expect(await solveNote(note.id, 1)).toEqual({ ok: false, error: "gone" });
    expect((await noteFor("adan", note.id))?.canRemove).toBe(true);
    expect(all(board(await removeNote(note.id, 1)))).toEqual([]);
    const own = await pin("ana", HELP);
    expect(all(board(await solveNote(own.id, 1)))).toEqual([]);
  });

  it("lets the team take an answer off a poster, never the words of a hand", async () => {
    const poster = await pin("fran", { kind: "cartel", text: "Hola" });
    const help = await pin("ana", HELP);
    as("beto");
    await answerNote(poster.id, "Algo feo", 1);
    await answerNote(help.id, "Te ayudo", 1);
    const beto = (await see("beto")).me.face!.id;
    as("caro");
    expect(await removeAnswer(poster.id, beto, 1)).toEqual({ ok: false, error: "unauthorized" });
    as("adan");
    await removeAnswer(poster.id, beto, 1);
    await removeAnswer(help.id, beto, 1);
    expect((await noteFor("ana", poster.id))?.answers).toEqual([]);
    expect((await noteFor("ana", help.id))?.answers).toHaveLength(1);
  });

  it("takes off what expired or belongs to someone hidden or without access, with their answers", async () => {
    const [old, hers, his] = [await pin("ana", { kind: "logro", text: "Vieja" }), await pin("caro", { kind: "logro", text: "De Caro" }), await pin("beto", { kind: "logro", text: "De Beto" })];
    as("caro");
    await answerNote(his.id, "", 1);
    await db().update(schema.boardNotes).set({ endsAt: new Date(Date.now() - 1000) }).where(eq(schema.boardNotes.id, old.id));
    await hideProfile(db(), "caro");
    expect(all(await see("adan")).map((n) => [n.id, n.answers.length])).toEqual([[his.id, 0]]);
    as("beto");
    expect(await answerNote(old.id, "", 1)).toEqual({ ok: false, error: "gone" });
    expect(await answerNote(hers.id, "", 1)).toEqual({ ok: false, error: "gone" });
    await db().delete(schema.allowedEmails).where(eq(schema.allowedEmails.email, "beto@example.com"));
    expect(all(await see("adan"))).toEqual([]);
    // What expired stays on the profile; what is still up, or was taken down, does not.
    const ana = (await see("ana")).me.face!.id;
    expect(await loadPastNotes(ana)).toMatchObject({ ok: true, notes: [{ text: "Vieja" }] });
    await hideProfile(db(), "ana");
    as("adan");
    expect(await loadPastNotes(ana)).toEqual({ ok: true, notes: [] });
  });

  it("tells the author what is new until they see it, and nothing that came later", async () => {
    const help = await pin("ana", HELP);
    const cheer = await pin("ana", { kind: "logro", text: "Sí" });
    as("beto");
    await answerNote(help.id, "Te ayudo", 1);
    await answerNote(cheer.id, "", 1);
    const { news } = await see("ana");
    expect(news).toMatchObject({ helpers: ["beto"], helpNoteId: help.id, cheers: 1, joined: 0 });
    expect(await pendingHands(db(), { userId: "ana", owners: [] }, new Date())).toMatchObject([{ helper: "beto", text: HELP.text }]);
    await new Promise((done) => setTimeout(done, 20));
    as("caro");
    await answerNote(help.id, "Yo también", 1);
    as("ana");
    expect(board(await markNewsSeen(news!.until, 1)).news).toMatchObject({ helpers: ["caro"], cheers: 0 });
    // Another person's reading marks nothing of hers.
    as("beto");
    await markNewsSeen(tomorrow(), 1);
    expect((await see("ana")).news?.helpers).toEqual(["caro"]);
  });

  it("offers an achievement once, without the company", async () => {
    const today = new Date().toISOString().slice(0, 10);
    const app = (id: string, estado: string) => db().insert(schema.applications).values({ userId: "ana", id, empresa: "Secreta SA", estado, estadoDesde: today, fecha: today });
    await app("a", "Entrevista");
    const { offer } = await see("ana");
    expect(offer).toEqual({ key: "a:Entrevista", text: "Conseguí una entrevista" });
    expect((await see("beto")).offer).toBeNull();
    expect(await pinOffer(offer!.key, 1)).toEqual({ ok: false, error: "gone" });
    as("ana");
    const results = await Promise.all([pinOffer(offer!.key, 1), pinOffer(offer!.key, 1)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    const after = await see("ana");
    expect(after).toMatchObject({ offer: null, notes: [{ kind: "logro", text: "Conseguí una entrevista" }] });
    expect(JSON.stringify(after)).not.toContain("Secreta");
    await app("b", "Oferta");
    as("ana");
    expect(board(await skipOffer("b:Oferta", 1))).toMatchObject({ offer: null, notes: [{}] });
  });

  it("shows twenty notes per page", async () => {
    for (let i = 0; i < 21; i++) await pin("adan", { kind: "dato", text: `n${i}` });
    const one = await see("ana");
    expect([one.notes.length, one.more]).toEqual([20, true]);
    const two = await see("ana", 2);
    expect([two.notes.length, two.more]).toEqual([21, false]);
  });
});
