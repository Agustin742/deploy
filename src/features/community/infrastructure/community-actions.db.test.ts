import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createDb, type DbHandle } from "@/shared/db/client";
import * as schema from "@/shared/db/schema";
import { testDatabaseUrl, truncateAllTables } from "@/shared/db/testing/test-db";

const database = vi.hoisted(() => ({ current: null as unknown }));
const who = vi.hoisted(() => ({ current: null as null | { user: { id: string } } }));
vi.mock("@/features/auth/infrastructure/session", () => ({ requireAllowedSession: async () => who.current }));
vi.mock("@/features/access/infrastructure/owner-env", () => ({ readOwnerEmails: () => ["fran@example.com"] }));
vi.mock("@/shared/db/get-db", () => ({ getDb: () => database.current }));

import { GET } from "@/app/api/comunidad/[id]/foto/route";
import { PAGE_SIZE } from "../domain/member-profile";
import { hideMyProfile, loadPeople, publishMyProfile, type SaveProfileInput } from "./community-actions";

const as = (id: string | null) => {
  who.current = id ? { user: { id } } : null;
};
const profile = (patch: Partial<SaveProfileInput> = {}): SaveProfileInput => ({
  name: "Ana", what: "QA", city: "", help: "", seeks: "", about: "", linkedin: "", portfolio: "", ...patch,
});
const JPEG = "data:image/jpeg;base64,/9j/AAAA";

describe("community actions", () => {
  let handle: DbHandle;
  const db = () => handle.db;
  const addPeople = async (ids: string[]) => {
    const at = new Date("2026-11-01T10:00:00Z");
    await db().insert(schema.user).values(ids.map((id) => ({ id, name: id, email: `${id}@example.com`, emailVerified: true, createdAt: at, updatedAt: at })));
    await db().insert(schema.allowedEmails).values(ids.filter((id) => id !== "fran").map((id) => ({ email: `${id}@example.com` })));
  };
  const publish = async (id: string, patch: Partial<SaveProfileInput> = {}) => {
    as(id);
    const result = await publishMyProfile(profile({ name: id, ...patch }));
    if (!result.ok || !result.mine) throw new Error("not published");
    return result.mine;
  };
  const names = async (query = "", offset = 0) => {
    const result = await loadPeople(query, offset);
    if (!result.ok) throw new Error(result.error);
    return result.people.map((p) => p.name);
  };
  const photoStatus = async (id: number) => (await GET(new Request("http://x"), { params: Promise.resolve({ id: String(id) }) })).status;

  beforeAll(() => {
    handle = createDb(testDatabaseUrl());
    database.current = handle.db;
  });
  afterAll(async () => {
    await handle.close();
  });
  beforeEach(async () => {
    as(null);
    await truncateAllTables(db());
    await addPeople(["fran", "ana", "beto"]);
  });

  it("refuses everything without a session", async () => {
    const { id } = await publish("ana", { photo: JPEG });
    as(null);
    for (const result of [await loadPeople("", 0), await publishMyProfile(profile()), await hideMyProfile()]) {
      expect(result).toEqual({ ok: false, error: "unauthorized" });
    }
    expect(await photoStatus(id)).toBe(404);
  });

  it("shows nobody until they publish, the host first and then the newest, without emails or account ids", async () => {
    as("beto");
    expect(await loadPeople("", 0)).toEqual({ ok: true, people: [], more: false, mine: null });
    await publish("fran");
    await publish("ana", { help: "SQL" });
    await publish("beto");
    const result = await loadPeople("", 0);
    expect(result).toMatchObject({ people: [{ name: "fran", host: true, mine: false }, { name: "beto", host: false, mine: true }, { name: "ana", help: "SQL" }] });
    expect(JSON.stringify(result)).not.toMatch(/example\.com|userId/);
  });

  it("hides a profile with its photo, keeps the texts for its owner, and brings it back", async () => {
    const { id, photo } = await publish("ana", { help: "SQL", photo: JPEG });
    expect(photo).toMatch(new RegExp(`^/api/comunidad/${id}/foto\\?v=.+`));
    as("beto");
    expect(await photoStatus(id)).toBe(200);
    as("ana");
    expect(await hideMyProfile()).toMatchObject({ ok: true, mine: { published: false, help: "SQL", photo } });
    expect(await names()).toEqual([]);
    expect(await photoStatus(id)).toBe(200);
    as("beto");
    expect(await photoStatus(id)).toBe(404);
    expect(await publish("ana", { help: "SQL" })).toMatchObject({ id, published: true, photo });
    expect(await names()).toEqual(["ana"]);
  });

  it("editing keeps the place in the list; coming back after hiding counts as new", async () => {
    await publish("ana");
    await publish("beto");
    await publish("ana", { city: "Lima" });
    expect(await names()).toEqual(["beto", "ana"]);
    await hideMyProfile();
    await publish("ana");
    expect(await names()).toEqual(["ana", "beto"]);
  });

  it("stops showing someone who lost access", async () => {
    const { id } = await publish("ana", { photo: JPEG });
    await db().delete(schema.allowedEmails).where(eq(schema.allowedEmails.email, "ana@example.com"));
    as("beto");
    expect(await names()).toEqual([]);
    expect(await photoStatus(id)).toBe(404);
  });

  it("stops showing someone whose access ended, and shows them again when it is renewed", async () => {
    const until = (accessUntil: Date) =>
      db().update(schema.allowedEmails).set({ accessUntil }).where(eq(schema.allowedEmails.email, "ana@example.com"));
    await publish("ana");
    as("beto");
    await until(new Date(Date.now() - 60_000));
    expect(await names()).toEqual([]);
    await until(new Date(Date.now() + 60 * 60_000));
    expect(await names()).toEqual(["ana"]);
  });

  it("finds by every word, ignoring accents and case, and takes % literally", async () => {
    await publish("ana", { what: "Diseñadora", city: "Córdoba" });
    await publish("beto", { what: "QA", city: "Córdoba" });
    expect(await names("cordoba")).toEqual(["beto", "ana"]);
    expect(await names("CORDOBA disenadora")).toEqual(["ana"]);
    expect(await names("%")).toEqual([]);
  });

  it("gives the list in pages and says when there are more", async () => {
    const ids = Array.from({ length: PAGE_SIZE + 2 }, (_, i) => `p${i}`);
    await addPeople(ids);
    for (const id of ids) await publish(id);
    const first = await loadPeople("", 0);
    const second = await loadPeople("", PAGE_SIZE);
    if (!first.ok || !second.ok) throw new Error("failed");
    expect([first.people.length, first.more, second.people.length, second.more]).toEqual([PAGE_SIZE, true, 2, false]);
    expect(new Set([...first.people, ...second.people].map((p) => p.id)).size).toBe(PAGE_SIZE + 2);
  });

  it("refuses bad links and photos that are not a JPEG, and removes the photo", async () => {
    as("ana");
    expect(await publishMyProfile(profile({ portfolio: "javascript:alert(1)" }))).toEqual({ ok: false, error: "invalid" });
    expect(await publishMyProfile(profile({ photo: "data:image/svg+xml;base64,PHN2Zz4=" }))).toEqual({ ok: false, error: "invalid_photo" });
    await publish("ana", { photo: JPEG });
    expect((await publish("ana", { photo: null })).photo).toBeNull();
  });
});
