import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createDb, type DbHandle } from "@/shared/db/client";
import * as schema from "@/shared/db/schema";
import { testDatabaseUrl, truncateAllTables } from "@/shared/db/testing/test-db";

type Staff = { session: { user: { email: string } }; role: "owner" | "admin" };
const staff = vi.hoisted(() => ({ current: null as null | Staff }));
const database = vi.hoisted(() => ({ current: null as unknown }));
const member = vi.hoisted(() => ({ current: null as null | { user: { id: string; email: string } } }));
vi.mock("@/features/auth/infrastructure/session", () => ({
  requireStaffSession: async () => staff.current,
  requireAllowedSession: async () => member.current,
}));
vi.mock("@/shared/db/get-db", () => ({ getDb: () => database.current }));

import { requestHelp } from "./help-actions";
import { addMemberNote, deleteMemberNote } from "./note-actions";
import { lastContactByMember, lastHelpByMember, listNotes } from "./notes-repository";

const as = (email: string, role: Staff["role"]) => {
  staff.current = { session: { user: { email } }, role };
};

describe("member note actions", () => {
  let handle: DbHandle;
  const db = () => handle.db;
  const previousOwners = process.env.OWNER_EMAILS;

  beforeAll(() => {
    handle = createDb(testDatabaseUrl());
    database.current = handle.db;
    process.env.OWNER_EMAILS = "owner@example.com";
  });
  afterAll(async () => {
    process.env.OWNER_EMAILS = previousOwners;
    await handle.close();
  });
  beforeEach(async () => {
    staff.current = null;
    member.current = null;
    await truncateAllTables(db());
    await db()
      .insert(schema.user)
      .values(
        ["ana", "beto", "owner", "carla", "dario"].map((id) => ({
          id,
          name: id === "carla" ? "Carla" : id,
          email: `${id}@example.com`,
          emailVerified: true,
          createdAt: new Date("2026-11-01T10:00:00Z"),
          updatedAt: new Date("2026-11-01T10:00:00Z"),
        })),
      );
    await db()
      .insert(schema.allowedEmails)
      .values([
        { email: "ana@example.com", mentorEmail: "carla@example.com" },
        { email: "beto@example.com" },
        { email: "carla@example.com", role: "admin" },
        { email: "dario@example.com", role: "admin" },
      ]);
  });

  it("rejects a caller who is not staff and writes nothing", async () => {
    expect(await addMemberNote("ana", "Hola", "note")).toEqual({ ok: false, error: "forbidden" });
    expect(await deleteMemberNote(1)).toEqual({ ok: false, error: "forbidden" });
    expect(await listNotes(db(), "ana")).toEqual([]);
  });

  it("lets an admin note their own member, newest first, with author name and delete rights", async () => {
    as("Carla@Example.com", "admin");
    await addMemberNote("ana", "  Primera llamada  ", "note");
    const result = await addMemberNote("ana", "Le escribí por WhatsApp", "contact");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.notes.map((n) => [n.kind, n.body, n.authorEmail, n.authorName, n.canDelete])).toEqual([
      ["contact", "Le escribí por WhatsApp", "carla@example.com", "Carla", true],
      ["note", "Primera llamada", "carla@example.com", "Carla", true],
    ]);
  });

  it("refuses an admin on a member they do not follow, and on the owner's pool", async () => {
    as("dario@example.com", "admin");
    expect(await addMemberNote("ana", "Hola", "note")).toEqual({ ok: false, error: "forbidden" });
    expect(await addMemberNote("beto", "Hola", "note")).toEqual({ ok: false, error: "forbidden" });
    expect(await addMemberNote("carla", "Hola", "note")).toEqual({ ok: false, error: "forbidden" });
    expect(await listNotes(db(), "ana")).toEqual([]);
  });

  it("refuses notes on an unknown user, an owner, or with invalid input", async () => {
    as("owner@example.com", "owner");
    expect(await addMemberNote("nadie", "Hola", "note")).toEqual({ ok: false, error: "forbidden" });
    expect(await addMemberNote("owner", "Hola", "note")).toEqual({ ok: false, error: "forbidden" });
    expect(await addMemberNote("ana", "   ", "note")).toEqual({ ok: false, error: "empty" });
    expect(await addMemberNote("ana", "x".repeat(2001), "note")).toEqual({ ok: false, error: "too_long" });
    expect(await addMemberNote("ana", "Hola", "otro" as "note")).toEqual({ ok: false, error: "invalid_kind" });
    expect(await listNotes(db(), "ana")).toEqual([]);
  });

  it("accepts a contact without text", async () => {
    as("owner@example.com", "owner");
    const result = await addMemberNote("beto", "", "contact");
    expect(result).toMatchObject({ ok: true, notes: [{ kind: "contact", body: "" }] });
  });

  it("lets the author or an owner delete a note, never another admin", async () => {
    as("carla@example.com", "admin");
    const added = await addMemberNote("ana", "Nota de Carla", "note");
    if (!added.ok) throw new Error("setup failed");
    const id = added.notes[0].id;

    as("dario@example.com", "admin");
    expect(await deleteMemberNote(id)).toEqual({ ok: false, error: "forbidden" });

    as("owner@example.com", "owner");
    const ownerNote = await addMemberNote("ana", "Nota de la owner", "note");
    if (!ownerNote.ok) throw new Error("setup failed");
    // Carla sees the owner's note but cannot delete it.
    as("carla@example.com", "admin");
    const seen = await addMemberNote("ana", "Otra", "note");
    expect(seen.ok && seen.notes.find((n) => n.body === "Nota de la owner")?.canDelete).toBe(false);
    expect(await deleteMemberNote(ownerNote.notes[0].id)).toEqual({ ok: false, error: "forbidden" });

    as("owner@example.com", "owner");
    const afterOwner = await deleteMemberNote(id);
    expect(afterOwner.ok && afterOwner.notes.map((n) => n.body)).toEqual(["Otra", "Nota de la owner"]);
    expect(await deleteMemberNote(999_999)).toEqual({ ok: false, error: "forbidden" });
  });

  it("reads the latest contact per member, ignoring plain notes", async () => {
    as("owner@example.com", "owner");
    await addMemberNote("ana", "Solo una nota", "note");
    await addMemberNote("beto", "Llamada", "contact");
    const contacts = await lastContactByMember(db(), ["ana", "beto"]);
    expect([...contacts.keys()]).toEqual(["beto"]);
    expect(contacts.get("beto")).toBeInstanceOf(Date);
    expect(await lastContactByMember(db(), [])).toEqual(new Map());
  });

  it("a member's request for help lands in their own Seguimiento, written by them", async () => {
    member.current = { user: { id: "ana", email: "Ana@Example.com" } };
    expect(await requestHelp("test", "Globant", "Frontend Dev", "")).toEqual({ ok: true });
    const [row] = await listNotes(db(), "ana");
    expect(row).toMatchObject({
      kind: "help",
      authorEmail: "ana@example.com",
      body: "Pidió ayuda con la prueba técnica de Globant (Frontend Dev).",
    });
    expect([...(await lastHelpByMember(db(), ["ana", "beto"])).keys()]).toEqual(["ana"]);
    expect([...(await lastContactByMember(db(), ["ana"])).keys()]).toEqual([]);
    as("carla@example.com", "admin");
    const seen = await addMemberNote("ana", "Hablamos", "note");
    expect(seen.ok && seen.notes.find((n) => n.kind === "help")).toMatchObject({ authorName: "ana", canDelete: false });
  });

  it("does not record a request for help without a session or with an unknown topic", async () => {
    expect(await requestHelp("test", "Globant", "", "")).toEqual({ ok: false, error: "unauthorized" });
    member.current = { user: { id: "ana", email: "ana@example.com" } };
    expect(await requestHelp("salary", "Globant", "", "")).toEqual({ ok: false, error: "invalid" });
    expect(await listNotes(db(), "ana")).toEqual([]);
  });

  it("does not let the staff write a note as a request for help", async () => {
    as("owner@example.com", "owner");
    expect(await addMemberNote("ana", "Hola", "help" as never)).toEqual({ ok: false, error: "invalid_kind" });
    expect(await listNotes(db(), "ana")).toEqual([]);
  });

  it("does not let an admin who lost the member delete their own old note", async () => {
    as("carla@example.com", "admin");
    const added = await addMemberNote("ana", "Mía", "note");
    if (!added.ok) throw new Error("setup failed");
    await db().update(schema.allowedEmails).set({ mentorEmail: "dario@example.com" }).where(eq(schema.allowedEmails.email, "ana@example.com"));
    expect(await deleteMemberNote(added.notes[0].id)).toEqual({ ok: false, error: "forbidden" });
    expect(await listNotes(db(), "ana")).toHaveLength(1);
  });

  it("rejects non-string and non-integer inputs and writes nothing", async () => {
    as("owner@example.com", "owner");
    expect(await addMemberNote(42 as never, "x", "note")).toEqual({ ok: false, error: "forbidden" });
    expect(await addMemberNote("ana", 5 as never, "note")).toEqual({ ok: false, error: "empty" });
    expect(await deleteMemberNote("1" as never)).toEqual({ ok: false, error: "forbidden" });
    expect(await deleteMemberNote(1.5)).toEqual({ ok: false, error: "forbidden" });
    expect(await listNotes(db(), "ana")).toEqual([]);
  });
});
