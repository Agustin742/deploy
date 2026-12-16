import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createDb, type DbHandle } from "@/shared/db/client";
import * as schema from "@/shared/db/schema";
import { testDatabaseUrl, truncateAllTables } from "@/shared/db/testing/test-db";
import { addDays } from "@/shared/lib/dates";

const database = vi.hoisted(() => ({ current: null as unknown }));
const who = vi.hoisted(() => ({ current: null as null | { user: { id: string } }, owner: false }));
vi.mock("@/features/auth/infrastructure/session", () => ({
  requireAllowedSession: async () => who.current,
  requireOwnerSession: async () => (who.owner ? who.current : null),
}));
vi.mock("@/shared/db/get-db", () => ({ getDb: () => database.current }));

import { eventsToday } from "../domain/event";
import { loadEvents, removeEvent, saveEvent, setGoing, setHostGoing, type SaveEventInput } from "./event-actions";
import { findImage, insertEvent, listEvents } from "./events-repository";

const as = (id: string | null, owner = false) => {
  who.current = id ? { user: { id } } : null;
  who.owner = owner;
};
const TODAY = eventsToday();
const event = (patch: Partial<SaveEventInput> = {}): SaveEventInput => ({
  name: "Noche de código", date: addDays(TODAY, 10), time: "19:00", online: false, place: "Lima", link: "https://example.com", hostGoing: false, ...patch,
});
const JPEG = "data:image/jpeg;base64,/9j/AAAA";

describe("event actions", () => {
  let handle: DbHandle;
  const db = () => handle.db;
  const published = async (patch: Partial<SaveEventInput> = {}) => {
    as("fran", true);
    const result = await saveEvent(event(patch));
    if (!result.ok) throw new Error(result.error);
    return result.events;
  };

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
    const at = new Date("2026-11-01T10:00:00Z");
    await db().insert(schema.user).values(["fran", "ana", "beto"].map((id) => ({ id, name: id, email: `${id}@example.com`, emailVerified: true, createdAt: at, updatedAt: at })));
  });

  it("lets only the owner publish, mark, edit and delete", async () => {
    const [{ id }] = await published();
    as("ana");
    for (const result of [await saveEvent(event()), await saveEvent(event({ id, name: "x" })), await setHostGoing(id, true), await removeEvent(id)]) {
      expect(result).toEqual({ ok: false, error: "unauthorized" });
    }
    expect(await listEvents(db(), TODAY)).toMatchObject([{ name: "Noche de código", hostGoing: false }]);
  });

  it("refuses incomplete events and images that are not a JPEG", async () => {
    as("fran", true);
    expect(await saveEvent(event({ link: "javascript:alert(1)" }))).toEqual({ ok: false, error: "invalid" });
    expect(await saveEvent(event({ image: "data:image/svg+xml;base64,PHN2Zz4=" }))).toEqual({ ok: false, error: "invalid_image" });
    expect(await listEvents(db(), TODAY)).toEqual([]);
  });

  it("lists from today on, soonest first", async () => {
    await published({ name: "Lejos", date: addDays(TODAY, 30) });
    await published({ name: "Hoy", date: TODAY });
    await insertEvent(db(), { ...event({ name: "Ayer", date: addDays(TODAY, -1) }) }, undefined);
    expect((await listEvents(db(), TODAY)).map((e) => e.name)).toEqual(["Hoy", "Lejos"]);
  });

  it("keeps the image on other edits, changes its address with a new one, and removes it", async () => {
    const [first] = await published({ image: JPEG });
    expect(first.image).toMatch(new RegExp(`^/api/eventos/${first.id}/imagen\\?v=.+`));
    expect(await findImage(db(), first.id)).toBe("/9j/AAAA");
    expect((await published({ id: first.id, name: "Otro" }))[0]).toMatchObject({ name: "Otro", image: first.image });
    expect((await published({ id: first.id, image: null }))[0].image).toBeNull();
    expect(await findImage(db(), first.id)).toBeNull();
  });

  it("counts everyone once, the host included, and each person sees their own answer", async () => {
    const [{ id }] = await published();
    await setHostGoing(id, true);
    as("ana");
    await setGoing(id, true);
    await setGoing(id, true);
    as("beto");
    expect(await loadEvents()).toMatchObject({ ok: true, events: [{ going: 2, mine: false, hostGoing: true }] });
    expect(await setGoing(id, true)).toMatchObject({ events: [{ going: 3, mine: true }] });
    expect(await setGoing(id, false)).toMatchObject({ events: [{ going: 2, mine: false }] });
  });

  it("refuses answers without a session, and to events that passed or do not exist", async () => {
    expect(await setGoing(1, true)).toEqual({ ok: false, error: "unauthorized" });
    expect(await loadEvents()).toEqual({ ok: false, error: "unauthorized" });
    await insertEvent(db(), event({ date: addDays(TODAY, -1) }), undefined);
    as("ana");
    expect(await setGoing(1, true)).toEqual({ ok: false, error: "not_found" });
    expect(await setGoing(999, true)).toEqual({ ok: false, error: "not_found" });
  });

  it("deletes the event with its answers", async () => {
    const [{ id }] = await published();
    as("ana");
    await setGoing(id, true);
    as("fran", true);
    expect(await removeEvent(id)).toEqual({ ok: true, events: [] });
    expect(await db().select().from(schema.eventAttendance)).toEqual([]);
    expect(await saveEvent(event({ id }))).toEqual({ ok: false, error: "not_found" });
  });
});
