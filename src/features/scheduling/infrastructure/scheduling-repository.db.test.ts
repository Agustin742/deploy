import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createDb, type DbHandle } from "@/shared/db/client";
import * as schema from "@/shared/db/schema";
import { testDatabaseUrl, truncateAllTables } from "@/shared/db/testing/test-db";
import {
  deleteAppointment,
  findAppointment,
  insertAppointment,
  listAllUpcoming,
  listUpcomingByMember,
  lastSessionByMember,
  listUpcomingByStaff,
  SlotTakenError,
  updateAppointmentTimes,
} from "./appointments-repository";
import {
  accessTokenFor,
  deleteConnection,
  findConnection,
  findConnectionStatus,
  saveConnection,
} from "./calendar-connection-repository";
import { readSettings, saveSettings } from "./settings-repository";

const SECRET = "a-secret-that-is-at-least-32-characters-long";
const google = { clientId: "cid", clientSecret: "csecret" };
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const at = (iso: string) => new Date(iso);

describe("scheduling repositories", () => {
  let handle: DbHandle;
  const db = () => handle.db;

  beforeAll(() => {
    handle = createDb(testDatabaseUrl());
  });
  afterAll(async () => {
    await handle.close();
  });
  beforeEach(async () => {
    await truncateAllTables(db());
    await db()
      .insert(schema.user)
      .values(
        ["rec", "rec2", "ana", "beto"].map((id) => ({
          id,
          name: id.toUpperCase(),
          email: `${id}@example.com`,
          emailVerified: true,
          createdAt: at("2026-11-01T10:00:00Z"),
          updatedAt: at("2026-11-01T10:00:00Z"),
        })),
      );
  });

  describe("calendar connection", () => {
    const input = { userId: "rec", googleEmail: "rec@gmail.com", refreshToken: "1//plain-refresh", scopes: "a b" };

    it("stores the refresh token encrypted and reads it back decrypted", async () => {
      await saveConnection(db(), input, SECRET);
      const [raw] = await db().select().from(schema.calendarConnections);
      expect(raw.refreshToken).not.toContain("plain-refresh");
      expect(raw.refreshToken.startsWith("v1.")).toBe(true);
      expect(await findConnection(db(), "rec", SECRET)).toMatchObject({
        userId: "rec",
        googleEmail: "rec@gmail.com",
        refreshToken: "1//plain-refresh",
        scopes: "a b",
      });
      expect(await findConnectionStatus(db(), "rec")).toEqual({
        googleEmail: "rec@gmail.com",
        scopes: "a b",
        connectedAt: expect.any(Date),
      });
    });

    it("upserts: connecting again replaces the previous connection", async () => {
      await saveConnection(db(), input, SECRET);
      await saveConnection(db(), { ...input, googleEmail: "other@gmail.com", refreshToken: "1//second" }, SECRET);
      const rows = await db().select().from(schema.calendarConnections);
      expect(rows).toHaveLength(1);
      expect((await findConnection(db(), "rec", SECRET))?.refreshToken).toBe("1//second");
    });

    it("returns null when there is none, and deletes", async () => {
      expect(await findConnection(db(), "rec", SECRET)).toBeNull();
      await saveConnection(db(), input, SECRET);
      await deleteConnection(db(), "rec");
      expect(await findConnectionStatus(db(), "rec")).toBeNull();
    });

    it("cannot be read with another secret", async () => {
      await saveConnection(db(), input, SECRET);
      await expect(findConnection(db(), "rec", "another-secret-that-is-at-least-32-chars")).rejects.toThrow();
    });

    it("is removed with its user", async () => {
      await saveConnection(db(), input, SECRET);
      await db().delete(schema.user).where(eq(schema.user.id, "rec"));
      expect(await db().select().from(schema.calendarConnections)).toEqual([]);
    });

    it("accessTokenFor refreshes with the decrypted token", async () => {
      await saveConnection(db(), input, SECRET);
      const fetchFn = vi.fn(async () => json({ access_token: "fresh", expires_in: 3600 }));
      expect(await accessTokenFor(db(), "rec", { secret: SECRET, google, fetchFn })).toBe("fresh");
      const body = new URLSearchParams((fetchFn.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
      expect(body.get("refresh_token")).toBe("1//plain-refresh");
    });

    it("accessTokenFor returns null without a connection", async () => {
      const fetchFn = vi.fn();
      expect(await accessTokenFor(db(), "rec", { secret: SECRET, google, fetchFn })).toBeNull();
      expect(fetchFn).not.toHaveBeenCalled();
    });

    it("accessTokenFor deletes the connection on invalid_grant and returns null", async () => {
      await saveConnection(db(), input, SECRET);
      const fetchFn = vi.fn(async () => json({ error: "invalid_grant" }, 400));
      expect(await accessTokenFor(db(), "rec", { secret: SECRET, google, fetchFn })).toBeNull();
      expect(await findConnectionStatus(db(), "rec")).toBeNull();
    });

    it("accessTokenFor keeps the connection on a transient failure", async () => {
      await saveConnection(db(), input, SECRET);
      const fetchFn = vi.fn(async () => json({}, 503));
      await expect(accessTokenFor(db(), "rec", { secret: SECRET, google, fetchFn })).rejects.toMatchObject({ code: "http_error" });
      expect(await findConnectionStatus(db(), "rec")).not.toBeNull();
    });

    it("accessTokenFor drops a connection that no longer decrypts (app secret changed)", async () => {
      await saveConnection(db(), input, SECRET);
      const fetchFn = vi.fn();
      const deps = { secret: "another-secret-that-is-at-least-32-chars", google, fetchFn };
      expect(await accessTokenFor(db(), "rec", deps)).toBeNull();
      expect(await findConnectionStatus(db(), "rec")).toBeNull();
      expect(fetchFn).not.toHaveBeenCalled();
    });
  });

  describe("settings", () => {
    it("is null until saved, then round-trips and overwrites", async () => {
      expect(await readSettings(db(), "rec")).toBeNull();
      await saveSettings(db(), "rec", { slotMinutes: 45, weekly: { mon: [["09:00", "12:00"]] } });
      expect(await readSettings(db(), "rec")).toEqual({ slotMinutes: 45, weekly: { mon: [["09:00", "12:00"]] } });
      await saveSettings(db(), "rec", { slotMinutes: 30 });
      expect(await readSettings(db(), "rec")).toEqual({ slotMinutes: 30 });
      expect(await db().select().from(schema.schedulingSettings)).toHaveLength(1);
    });
  });

  describe("appointments", () => {
    const base = {
      memberId: "ana",
      staffUserId: "rec",
      startAt: at("2026-12-10T15:00:00Z"),
      endAt: at("2026-12-10T15:45:00Z"),
      googleEventId: "evt1",
      meetUrl: "https://meet.google.com/abc",
    };
    const now = at("2026-12-09T00:00:00Z");

    it("inserts and finds with member and staff joined", async () => {
      const id = await insertAppointment(db(), base);
      expect(id).toBeGreaterThan(0);
      expect(await findAppointment(db(), id)).toEqual({
        id,
        startAt: base.startAt,
        endAt: base.endAt,
        googleEventId: "evt1",
        meetUrl: "https://meet.google.com/abc",
        paymentId: null,
        member: { id: "ana", name: "ANA", email: "ana@example.com" },
        staff: { id: "rec", name: "REC", email: "rec@example.com" },
      });
      expect(await findAppointment(db(), id + 100)).toBeNull();
    });

    it("rejects a second session at the same start for the same recruiter with SlotTakenError", async () => {
      await insertAppointment(db(), base);
      await expect(insertAppointment(db(), { ...base, memberId: "beto", googleEventId: "evt2" })).rejects.toBeInstanceOf(SlotTakenError);
      expect(await db().select().from(schema.appointments)).toHaveLength(1);
    });

    it("allows the same start for a different recruiter", async () => {
      await insertAppointment(db(), base);
      await insertAppointment(db(), { ...base, staffUserId: "rec2", memberId: "beto", googleEventId: "evt2" });
      expect(await db().select().from(schema.appointments)).toHaveLength(2);
    });

    it("gives each member the start of their latest session that already ended", async () => {
      await insertAppointment(db(), { ...base, startAt: at("2026-11-01T15:00:00Z"), endAt: at("2026-11-01T15:45:00Z"), googleEventId: "old" });
      await insertAppointment(db(), { ...base, startAt: at("2026-12-01T15:00:00Z"), endAt: at("2026-12-01T15:45:00Z"), googleEventId: "past" });
      await insertAppointment(db(), base);
      await insertAppointment(db(), { ...base, memberId: "beto", staffUserId: "rec2", googleEventId: "future" });

      const last = await lastSessionByMember(db(), ["ana", "beto"], now);
      expect([...last]).toEqual([["ana", at("2026-12-01T15:00:00Z")]]);
      expect(await lastSessionByMember(db(), [], now)).toEqual(new Map());
    });

    it("lists upcoming by member, by staff and all, soonest first, skipping past sessions", async () => {
      await insertAppointment(db(), { ...base, startAt: at("2026-12-12T15:00:00Z"), endAt: at("2026-12-12T15:45:00Z"), googleEventId: "later" });
      await insertAppointment(db(), base);
      await insertAppointment(db(), { ...base, startAt: at("2026-12-01T15:00:00Z"), endAt: at("2026-12-01T15:45:00Z"), googleEventId: "past" });
      await insertAppointment(db(), { ...base, memberId: "beto", staffUserId: "rec2", googleEventId: "other" });

      expect((await listUpcomingByMember(db(), "ana", now)).map((a) => a.googleEventId)).toEqual(["evt1", "later"]);
      expect((await listUpcomingByStaff(db(), "rec2", now)).map((a) => a.googleEventId)).toEqual(["other"]);
      expect((await listAllUpcoming(db(), now)).map((a) => a.googleEventId)).toEqual(["evt1", "other", "later"]);
    });

    it("keeps a session in progress in the upcoming list", async () => {
      await insertAppointment(db(), base);
      expect(await listAllUpcoming(db(), at("2026-12-10T15:20:00Z"))).toHaveLength(1);
      expect(await listAllUpcoming(db(), at("2026-12-10T15:45:00Z"))).toHaveLength(0);
    });

    it("deletes", async () => {
      const id = await insertAppointment(db(), base);
      await deleteAppointment(db(), id);
      expect(await findAppointment(db(), id)).toBeNull();
    });

    it("updates times, and refuses a move onto another session of the same recruiter", async () => {
      const id = await insertAppointment(db(), base);
      const other = await insertAppointment(db(), { ...base, memberId: "beto", startAt: at("2026-12-11T15:00:00Z"), endAt: at("2026-12-11T15:45:00Z"), googleEventId: "evt2" });
      await updateAppointmentTimes(db(), id, at("2026-12-10T16:00:00Z"), at("2026-12-10T16:45:00Z"));
      expect((await findAppointment(db(), id))?.startAt).toEqual(at("2026-12-10T16:00:00Z"));
      await expect(updateAppointmentTimes(db(), other, at("2026-12-10T16:00:00Z"), at("2026-12-10T16:45:00Z"))).rejects.toBeInstanceOf(SlotTakenError);
    });

    it("is removed with the member or the recruiter", async () => {
      await insertAppointment(db(), base);
      await db().delete(schema.user).where(eq(schema.user.id, "ana"));
      expect(await db().select().from(schema.appointments)).toEqual([]);
    });
  });
});
