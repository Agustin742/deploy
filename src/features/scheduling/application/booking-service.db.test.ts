import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createDb, type DbHandle } from "@/shared/db/client";
import * as schema from "@/shared/db/schema";
import { testDatabaseUrl, truncateAllTables } from "@/shared/db/testing/test-db";
import { emptyAvailability } from "../domain/availability";
import { insertAppointment, listUpcomingByMember } from "../infrastructure/appointments-repository";
import { saveSettings } from "../infrastructure/settings-repository";
import { book, bookingState, cancel, listForStaff, mentorFor, type BookingDeps, type CancelActor, type StaffActor } from "./booking-service";

const NOW = new Date("2026-12-08T12:00:00Z");
const SLOT = "2026-12-09T10:00:00.000Z";
const OWNERS = ["owner1@example.com", "owner2@example.com"];

/** Every weekday, whole day, 60-minute sessions, in UTC: any hour is offered. */
function openAvailability() {
  const a = emptyAvailability();
  a.timezone = "UTC";
  a.slotMinutes = 60;
  for (const day of [0, 1, 2, 3, 4, 5, 6] as const) a.weekly[day] = [{ start: "00:00", end: "24:00" }];
  return a;
}

describe("booking service", () => {
  let handle: DbHandle;
  const db = () => handle.db;
  const connected = new Set<string>();
  let busy: { start: Date; end: Date }[] = [];
  let events: Map<string, { start: Date; end: Date }>;
  let eventCount = 0;
  let calendar: {
    queryBusy: ReturnType<typeof vi.fn>;
    insertEvent: ReturnType<typeof vi.fn>;
    getEvent: ReturnType<typeof vi.fn>;
    deleteEvent: ReturnType<typeof vi.fn>;
  };
  const deps = (): BookingDeps => ({
    db: db(),
    now: () => NOW,
    ownerEmails: OWNERS,
    accessToken: async (userId) => (connected.has(userId) ? `token-${userId}` : null),
    calendar: calendar as unknown as BookingDeps["calendar"],
    newId: () => "request-1",
  });
  const ana = { id: "ana", email: "ana@example.com", name: "Ana Pérez" };

  beforeAll(() => {
    handle = createDb(testDatabaseUrl());
  });
  afterAll(async () => {
    await handle.close();
  });

  beforeEach(async () => {
    connected.clear();
    busy = [];
    events = new Map();
    eventCount = 0;
    calendar = {
      queryBusy: vi.fn(async () => busy),
      insertEvent: vi.fn(async (_token: string, event: { start: Date; end: Date }) => {
        const id = `ev-${++eventCount}`;
        events.set(id, { start: event.start, end: event.end });
        return { id, meetUrl: "https://meet.google.com/abc-defg-hij" };
      }),
      getEvent: vi.fn(async (_token: string, id: string) => {
        const event = events.get(id);
        return event ? { ...event, status: "confirmed" } : null;
      }),
      deleteEvent: vi.fn(async (_token: string, id: string) => {
        events.delete(id);
      }),
    };
    await truncateAllTables(db());
    const at = new Date("2026-11-01T10:00:00Z");
    await db()
      .insert(schema.user)
      .values(
        ["ana", "beto", "eva", "owner1", "owner2", "carla", "dario"].map((id) => ({
          id,
          name: id === "ana" ? "Ana Pérez" : id,
          email: `${id}@example.com`,
          emailVerified: true,
          createdAt: at,
          updatedAt: at,
        })),
      );
    await db()
      .insert(schema.allowedEmails)
      .values([
        { email: "ana@example.com", mentorEmail: "carla@example.com" },
        { email: "eva@example.com", mentorEmail: "carla@example.com" },
        { email: "beto@example.com" },
        { email: "carla@example.com", role: "admin" },
        { email: "dario@example.com", role: "admin" },
      ]);
  });

  /** Connects the user's calendar and gives them open availability. */
  const enable = async (userId: string) => {
    connected.add(userId);
    await db()
      .insert(schema.calendarConnections)
      .values({ userId, googleEmail: `${userId}@gmail.com`, refreshToken: "cipher", scopes: "s" });
    await saveSettings(db(), userId, openAvailability());
  };

  const member = (actor: string): CancelActor => ({ kind: "member", userId: actor });
  const staff = (id: string, role: "owner" | "admin"): StaffActor => ({
    kind: "staff",
    userId: id,
    email: `${id}@example.com`,
    role,
  });

  describe("mentorFor", () => {
    it("is the admin named by the allowlist", async () => {
      expect(await mentorFor(deps(), ana)).toMatchObject({ id: "carla" });
    });

    it("falls back to the first owner, in OWNER_EMAILS order, with a calendar connection", async () => {
      await enable("owner2");
      expect(await mentorFor(deps(), { id: "beto", email: "beto@example.com", name: "beto" })).toMatchObject({ id: "owner2" });
      await enable("owner1");
      expect(await mentorFor(deps(), { id: "beto", email: "beto@example.com", name: "beto" })).toMatchObject({ id: "owner1" });
    });

    it("is null for the owner pool when no owner connected a calendar", async () => {
      expect(await mentorFor(deps(), { id: "beto", email: "beto@example.com", name: "beto" })).toBeNull();
    });
  });

  describe("bookingState", () => {
    it("is not ready, and offers nothing, until the mentor connected a calendar and set hours", async () => {
      expect(await bookingState(deps(), ana)).toMatchObject({ mentor: { name: "carla" }, ready: false, next: null, slots: [] });
      connected.add("carla");
      await db().insert(schema.calendarConnections).values({ userId: "carla", googleEmail: "c@gmail.com", refreshToken: "x", scopes: "s" });
      expect((await bookingState(deps(), ana)).ready).toBe(false);
      expect(calendar.queryBusy).not.toHaveBeenCalled();
    });

    it("offers the free slots of the window minus what Google reports busy", async () => {
      await enable("carla");
      busy = [{ start: new Date("2026-12-09T00:00:00Z"), end: new Date("2026-12-09T01:00:00Z") }];
      const state = await bookingState(deps(), ana);
      expect(state.ready).toBe(true);
      expect(state.slots[0]).toEqual({ start: "2026-12-09T01:00:00.000Z", end: "2026-12-09T02:00:00.000Z" });
    });
  });

  describe("past sessions", () => {
    it("lists the member's sessions that already ended, newest first, without upcoming ones or unfinished bookings", async () => {
      const at = (iso: string) => new Date(iso);
      const row = (start: string, end: string, eventId: string) => ({ memberId: "ana", staffUserId: "carla", startAt: at(start), endAt: at(end), googleEventId: eventId, meetUrl: "" });
      await insertAppointment(db(), row("2026-11-10T14:00:00Z", "2026-11-10T14:45:00Z", "old"));
      await insertAppointment(db(), row("2026-12-01T14:00:00Z", "2026-12-01T14:45:00Z", "recent"));
      await insertAppointment(db(), row("2026-11-20T14:00:00Z", "2026-11-20T14:45:00Z", ""));
      await insertAppointment(db(), row("2026-12-10T14:00:00Z", "2026-12-10T14:45:00Z", "coming"));
      await insertAppointment(db(), { ...row("2026-12-02T14:00:00Z", "2026-12-02T14:45:00Z", "other"), memberId: "eva" });

      const state = await bookingState(deps(), ana);
      expect(state.past).toEqual([
        { id: expect.any(Number), startAt: "2026-12-01T14:00:00.000Z", mentorName: "carla" },
        { id: expect.any(Number), startAt: "2026-11-10T14:00:00.000Z", mentorName: "carla" },
      ]);
    });
  });

  describe("book", () => {
    it("creates the row first, then the event with the member as attendee, and returns the next session", async () => {
      await enable("carla");
      const result = await book(deps(), ana, SLOT);
      expect(result).toMatchObject({ ok: true });
      expect(calendar.insertEvent).toHaveBeenCalledWith(
        "token-carla",
        expect.objectContaining({
          summary: "Sesión de mentoría · Ana Pérez",
          attendeeEmail: "ana@example.com",
          requestId: "request-1",
          start: new Date(SLOT),
          end: new Date("2026-12-09T11:00:00.000Z"),
        }),
      );
      const rows = await listUpcomingByMember(db(), "ana", NOW);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ googleEventId: "ev-1", meetUrl: "https://meet.google.com/abc-defg-hij" });
      const state = await bookingState(deps(), ana);
      expect(state.next).toMatchObject({ meetUrl: "https://meet.google.com/abc-defg-hij", mentorName: "carla" });
      expect(state.slots).toEqual([]);
    });

    it("allows one upcoming session per member", async () => {
      await enable("carla");
      await book(deps(), ana, SLOT);
      expect(await book(deps(), ana, "2026-12-09T14:00:00.000Z")).toEqual({ ok: false, error: "already_booked" });
      expect(calendar.insertEvent).toHaveBeenCalledTimes(1);
    });

    it("keeps one upcoming session when the same member books two slots at once", async () => {
      await enable("carla");
      const results = await Promise.all([book(deps(), ana, SLOT), book(deps(), ana, "2026-12-09T14:00:00.000Z")]);
      expect(results.filter((r) => r.ok)).toHaveLength(1);
      expect(results.filter((r) => !r.ok)).toEqual([{ ok: false, error: "already_booked" }]);
      expect(await listUpcomingByMember(db(), "ana", NOW)).toHaveLength(1);
      expect(calendar.insertEvent).toHaveBeenCalledTimes(1);
    });

    it("rejects a start that is not an offered slot, without touching the calendar", async () => {
      await enable("carla");
      busy = [{ start: new Date(SLOT), end: new Date("2026-12-09T11:00:00Z") }];
      expect(await book(deps(), ana, SLOT)).toEqual({ ok: false, error: "slot_taken" });
      expect(await book(deps(), ana, "2026-12-09T10:30:00.000Z")).toEqual({ ok: false, error: "slot_taken" });
      expect(await book(deps(), ana, "not a date")).toEqual({ ok: false, error: "invalid_start" });
      expect(calendar.insertEvent).not.toHaveBeenCalled();
      expect(await listUpcomingByMember(db(), "ana", NOW)).toEqual([]);
    });

    it("answers not_ready when the mentor has no calendar or hours", async () => {
      expect(await book(deps(), ana, SLOT)).toEqual({ ok: false, error: "not_ready" });
    });

    it("lets only one of two members who race for the same slot win", async () => {
      await enable("carla");
      const eva = { id: "eva", email: "eva@example.com", name: "eva" };
      const results = await Promise.all([book(deps(), ana, SLOT), book(deps(), eva, SLOT)]);
      expect(results.filter((r) => r.ok)).toHaveLength(1);
      expect(results.filter((r) => !r.ok)).toEqual([{ ok: false, error: "slot_taken" }]);
      expect(calendar.insertEvent).toHaveBeenCalledTimes(1);
    });

    it("rolls the row back when Google fails", async () => {
      await enable("carla");
      calendar.insertEvent.mockRejectedValueOnce(new Error("boom"));
      expect(await book(deps(), ana, SLOT)).toEqual({ ok: false, error: "calendar_error" });
      expect(await listUpcomingByMember(db(), "ana", NOW)).toEqual([]);
      // The slot is free again.
      expect(await book(deps(), ana, SLOT)).toMatchObject({ ok: true });
    });
  });

  describe("cancel", () => {
    const booked = async () => {
      await enable("carla");
      await book(deps(), ana, SLOT);
      const [row] = await listUpcomingByMember(db(), "ana", NOW);
      return row.id;
    };

    it("lets the member cancel their own session: the event is deleted, then the row", async () => {
      const id = await booked();
      expect(await cancel(deps(), member("ana"), id)).toEqual({ ok: true });
      expect(calendar.deleteEvent).toHaveBeenCalledWith("token-carla", "ev-1");
      expect(await listUpcomingByMember(db(), "ana", NOW)).toEqual([]);
    });

    it("refuses another member, an admin who neither is the recruiter nor follows the member, and unknown ids", async () => {
      const id = await booked();
      expect(await cancel(deps(), member("beto"), id)).toEqual({ ok: false, error: "forbidden" });
      expect(await cancel(deps(), staff("dario", "admin"), id)).toEqual({ ok: false, error: "forbidden" });
      expect(await cancel(deps(), member("ana"), 999_999)).toEqual({ ok: false, error: "forbidden" });
      expect(calendar.deleteEvent).not.toHaveBeenCalled();
      expect(await listUpcomingByMember(db(), "ana", NOW)).toHaveLength(1);
    });

    it("lets the recruiter cancel", async () => {
      const id = await booked();
      expect(await cancel(deps(), staff("carla", "admin"), id)).toEqual({ ok: true });
      expect(await listUpcomingByMember(db(), "ana", NOW)).toEqual([]);
    });

    it("lets an owner, and an admin who follows the member, cancel a session held with someone else", async () => {
      connected.add("owner1");
      const insert = async () => {
        events.set("ev-x", { start: new Date(SLOT), end: new Date("2026-12-09T11:00:00Z") });
        const [result] = await db()
          .insert(schema.appointments)
          .values({ memberId: "ana", staffUserId: "owner1", startAt: new Date(SLOT), endAt: new Date("2026-12-09T11:00:00Z"), googleEventId: "ev-x", meetUrl: "" });
        return result.insertId;
      };
      const first = await insert();
      expect(await cancel(deps(), staff("dario", "admin"), first)).toEqual({ ok: false, error: "forbidden" });
      expect(await cancel(deps(), staff("carla", "admin"), first)).toEqual({ ok: true });
      expect(calendar.deleteEvent).toHaveBeenCalledWith("token-owner1", "ev-x");
      const second = await insert();
      expect(await cancel(deps(), staff("owner2", "owner"), second)).toEqual({ ok: true });
    });

    it("keeps the row when Google refuses to delete the event", async () => {
      const id = await booked();
      calendar.deleteEvent.mockRejectedValueOnce(new Error("boom"));
      expect(await cancel(deps(), member("ana"), id)).toEqual({ ok: false, error: "calendar_error" });
      expect(await listUpcomingByMember(db(), "ana", NOW)).toHaveLength(1);
    });
  });

  describe("reconcile (when listing)", () => {
    it("drops a session deleted in Google and follows one moved there", async () => {
      await enable("carla");
      await book(deps(), ana, SLOT);
      events.set("ev-1", { start: new Date("2026-12-09T15:00:00Z"), end: new Date("2026-12-09T16:00:00Z") });
      const moved = await bookingState(deps(), ana);
      expect(moved.next).toMatchObject({ startAt: "2026-12-09T15:00:00.000Z", endAt: "2026-12-09T16:00:00.000Z" });
      expect((await listUpcomingByMember(db(), "ana", NOW))[0].startAt).toEqual(new Date("2026-12-09T15:00:00Z"));

      events.delete("ev-1");
      const gone = await bookingState(deps(), ana);
      expect(gone.next).toBeNull();
      expect(gone.slots.length).toBeGreaterThan(0);
      expect(await listUpcomingByMember(db(), "ana", NOW)).toEqual([]);
    });

    it("keeps the sessions and flags the recruiter when their calendar is no longer connected", async () => {
      await enable("carla");
      await book(deps(), ana, SLOT);
      connected.delete("carla");
      const listed = await listForStaff(deps(), staff("owner1", "owner"));
      expect(listed.sessions).toHaveLength(1);
      expect(listed.disconnected).toEqual(["carla"]);
      expect(await listUpcomingByMember(db(), "ana", NOW)).toHaveLength(1);
    });

    it("keeps a session when Google cannot be reached", async () => {
      await enable("carla");
      await book(deps(), ana, SLOT);
      calendar.getEvent.mockRejectedValueOnce(new Error("offline"));
      expect((await listForStaff(deps(), staff("owner1", "owner"))).sessions).toHaveLength(1);
    });
  });

  describe("listForStaff", () => {
    it("shows an owner every upcoming session and an admin only the ones they hold", async () => {
      await enable("carla");
      await enable("owner1");
      await book(deps(), ana, SLOT);
      await book(deps(), { id: "beto", email: "beto@example.com", name: "beto" }, "2026-12-09T12:00:00.000Z");
      const all = await listForStaff(deps(), staff("owner2", "owner"));
      expect(all.sessions.map((s) => [s.member.id, s.recruiter.id])).toEqual([
        ["ana", "carla"],
        ["beto", "owner1"],
      ]);
      const mine = await listForStaff(deps(), staff("carla", "admin"));
      expect(mine.sessions.map((s) => s.member.id)).toEqual(["ana"]);
      expect((await listForStaff(deps(), staff("dario", "admin"))).sessions).toEqual([]);
    });
  });
});
