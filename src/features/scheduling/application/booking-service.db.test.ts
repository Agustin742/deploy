import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { allowedEmails } from "@/features/access/infrastructure/schema";
import { createDb, type DbHandle } from "@/shared/db/client";
import * as schema from "@/shared/db/schema";
import { testDatabaseUrl, truncateAllTables } from "@/shared/db/testing/test-db";
import { emptyAvailability } from "../domain/availability";
import { insertAppointment, listUpcomingByMember } from "../infrastructure/appointments-repository";
import { saveSettings } from "../infrastructure/settings-repository";
import { countSessionCredits } from "@/features/payments/infrastructure/session-credits";
import { listRequestsByMember } from "../infrastructure/requests-repository";
import { recordPayment, createPurchase } from "@/features/payments/infrastructure/payments-repository";
import {
  bookingState,
  cancel,
  cancelRequest,
  confirmRequest,
  declineRequest,
  listForStaff,
  mentorFor,
  requestSession,
  settlePaidRequest,
  type BookingDeps,
  type CancelActor,
  type MemberRef,
  type StaffActor,
} from "./booking-service";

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
  let sessionPrice: number | null = null;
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
    sessionPrice,
    accessToken: async (userId) => (connected.has(userId) ? `token-${userId}` : null),
    calendar: calendar as unknown as BookingDeps["calendar"],
    newId: () => "request-1",
  });
  const ana = { id: "ana", email: "ana@example.com", name: "Ana Pérez" };
  const eva = { id: "eva", email: "eva@example.com", name: "eva" };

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
    sessionPrice = null;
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

  /** The member's pending request id. */
  const pendingId = async (memberId: string) => {
    const row = (await listRequestsByMember(db(), memberId, NOW)).find((r) => r.status === "pending");
    if (!row) throw new Error(`no pending request for ${memberId}`);
    return row.id;
  };

  /** A confirmed session: the member asks, an owner confirms the payment. */
  const bookNow = async (who: MemberRef, start: string) => {
    expect(await requestSession(deps(), who, start)).toEqual({ ok: true });
    expect(await confirmRequest(deps(), staff("owner1", "owner"), await pendingId(who.id))).toEqual({ ok: true });
  };

  describe("sessions paid with Mercado Pago", () => {
    const beto = { id: "beto", email: "beto@example.com", name: "beto" };
    let paid = 0;
    const pay = async (email: string) => {
      const purchaseId = await createPurchase(db(), { planId: "session", email, payerEmail: email });
      await recordPayment(db(), { id: String(++paid), purchaseId, status: "approved", amount: 51_000, received: 49_000, updatedAt: NOW });
    };
    const credits = async () => (await bookingState(deps(), beto)).paidSessions;

    it("offers the price only to the founders' own members", async () => {
      await enable("owner1");
      await enable("carla");
      expect((await bookingState(deps(), beto)).sessionPrice).toBeNull();
      sessionPrice = 51_000;
      expect((await bookingState(deps(), beto)).sessionPrice).toBe(51_000);
      expect((await bookingState(deps(), ana)).sessionPrice).toBeNull();
    });

    it("confirms the time asked for once it is paid, and uses that payment up", async () => {
      await enable("owner1");
      await requestSession(deps(), beto, SLOT);
      expect(await settlePaidRequest(deps(), beto)).toBe(false);
      await pay(beto.email);
      expect(await settlePaidRequest(deps(), beto)).toBe(true);
      expect(await bookingState(deps(), beto)).toMatchObject({ next: { startAt: SLOT }, request: null, paidSessions: 0 });
      expect(await settlePaidRequest(deps(), beto)).toBe(false);
      expect(calendar.insertEvent).toHaveBeenCalledTimes(1);
    });

    it("keeps the payment for another time when the one asked for was taken, or Google fails", async () => {
      await enable("owner1");
      await requestSession(deps(), beto, SLOT);
      await pay(beto.email);
      calendar.insertEvent.mockRejectedValueOnce(new Error("boom"));
      expect(await settlePaidRequest(deps(), beto)).toBe(false);
      expect(await bookingState(deps(), beto)).toMatchObject({ request: { status: "pending" }, paidSessions: 1 });
      busy = [{ start: new Date(SLOT), end: new Date("2026-12-09T11:00:00Z") }];
      expect(await settlePaidRequest(deps(), beto)).toBe(false);
      expect(await bookingState(deps(), beto)).toMatchObject({ request: { status: "unavailable" }, paidSessions: 1 });
    });

    it("never uses a payment to the founders with another coach", async () => {
      await enable("carla");
      await requestSession(deps(), ana, SLOT);
      await pay(ana.email);
      expect(await settlePaidRequest(deps(), ana)).toBe(false);
      await confirmRequest(deps(), staff("carla", "admin"), await pendingId("ana"));
      expect(await countSessionCredits(db(), ana.email)).toBe(1);
    });

    it("uses the payment too when an owner confirms by hand", async () => {
      await enable("owner1");
      await requestSession(deps(), beto, SLOT);
      await pay(beto.email);
      expect(await confirmRequest(deps(), staff("owner1", "owner"), await pendingId("beto"))).toEqual({ ok: true });
      expect(await credits()).toBe(0);
    });

    it("gives the paid session back when it is cancelled before it starts, never after", async () => {
      await enable("owner1");
      await requestSession(deps(), beto, SLOT);
      await pay(beto.email);
      await settlePaidRequest(deps(), beto);
      const [row] = await listUpcomingByMember(db(), "beto", NOW);
      const during = { ...deps(), now: () => new Date("2026-12-09T10:05:00Z") };
      expect(await cancel(during, member("beto"), row.id)).toEqual({ ok: false, error: "forbidden" });
      expect(await credits()).toBe(0);
      expect(await cancel(deps(), member("beto"), row.id)).toEqual({ ok: true });
      expect(await credits()).toBe(1);
    });

    it("keeps the request to try again when both run at once and Google fails", async () => {
      await enable("owner1");
      await requestSession(deps(), beto, SLOT);
      await pay(beto.email);
      calendar.insertEvent.mockRejectedValue(new Error("boom"));
      await Promise.all([settlePaidRequest(deps(), beto), settlePaidRequest(deps(), beto)]);
      expect(await bookingState(deps(), beto)).toMatchObject({ request: { status: "pending" }, paidSessions: 1 });
    });

    it("books one session when the notice and the Agenda settle at the same time", async () => {
      await enable("owner1");
      await requestSession(deps(), beto, SLOT);
      await pay(beto.email);
      await pay(beto.email);
      await Promise.all([settlePaidRequest(deps(), beto), settlePaidRequest(deps(), beto)]);
      expect(await listUpcomingByMember(db(), "beto", NOW)).toHaveLength(1);
      expect(await credits()).toBe(1);
    });
  });

  describe("mentorFor", () => {
    it("is the admin named by the allowlist", async () => {
      expect(await mentorFor(deps(), ana)).toMatchObject({ id: "carla" });
    });

    it("is nobody once the admin's access ended", async () => {
      await db().update(allowedEmails).set({ accessUntil: NOW }).where(eq(allowedEmails.email, "carla@example.com"));
      expect(await mentorFor(deps(), ana)).toBeNull();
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

  describe("requestSession", () => {
    it("creates a pending request without touching Google Calendar, and stops offering slots to that member", async () => {
      await enable("carla");
      expect(await requestSession(deps(), ana, SLOT)).toEqual({ ok: true });
      expect(calendar.insertEvent).not.toHaveBeenCalled();
      expect(await listUpcomingByMember(db(), "ana", NOW)).toEqual([]);
      const state = await bookingState(deps(), ana);
      expect(state.next).toBeNull();
      expect(state.request).toEqual({ id: expect.any(Number), startAt: SLOT, endAt: "2026-12-09T11:00:00.000Z", status: "pending", mentorName: "carla" });
      expect(state.slots).toEqual([]);
    });

    it("does not block the time: another member still sees it and can ask for it too", async () => {
      await enable("carla");
      await requestSession(deps(), ana, SLOT);
      const evaState = await bookingState(deps(), eva);
      expect(evaState.slots.map((s) => s.start)).toContain(SLOT);
      expect(await requestSession(deps(), eva, SLOT)).toEqual({ ok: true });
    });

    it("allows one pending request and one upcoming session per member", async () => {
      await enable("carla");
      await requestSession(deps(), ana, SLOT);
      expect(await requestSession(deps(), ana, "2026-12-09T14:00:00.000Z")).toEqual({ ok: false, error: "already_requested" });
      await confirmRequest(deps(), staff("owner1", "owner"), await pendingId("ana"));
      expect(await requestSession(deps(), ana, "2026-12-09T14:00:00.000Z")).toEqual({ ok: false, error: "already_booked" });
    });

    it("keeps one pending request when the same member asks for two slots at once", async () => {
      await enable("carla");
      const results = await Promise.all([requestSession(deps(), ana, SLOT), requestSession(deps(), ana, "2026-12-09T14:00:00.000Z")]);
      expect(results.filter((r) => r.ok)).toHaveLength(1);
      expect(results.filter((r) => !r.ok)).toEqual([{ ok: false, error: "already_requested" }]);
      expect((await listRequestsByMember(db(), "ana", NOW)).filter((r) => r.status === "pending")).toHaveLength(1);
    });

    it("rejects a start that is not an offered slot, and answers not_ready without calendar or hours", async () => {
      expect(await requestSession(deps(), ana, SLOT)).toEqual({ ok: false, error: "not_ready" });
      await enable("carla");
      busy = [{ start: new Date(SLOT), end: new Date("2026-12-09T11:00:00Z") }];
      expect(await requestSession(deps(), ana, SLOT)).toEqual({ ok: false, error: "slot_taken" });
      expect(await requestSession(deps(), ana, "2026-12-09T10:30:00.000Z")).toEqual({ ok: false, error: "slot_taken" });
      expect(await requestSession(deps(), ana, "not a date")).toEqual({ ok: false, error: "invalid_start" });
      expect(await listRequestsByMember(db(), "ana", NOW)).toEqual([]);
    });

    it("replaces the member's answered requests with the new one", async () => {
      await enable("carla");
      await requestSession(deps(), ana, SLOT);
      await declineRequest(deps(), staff("carla", "admin"), await pendingId("ana"));
      expect((await bookingState(deps(), ana)).request?.status).toBe("declined");
      await requestSession(deps(), ana, "2026-12-09T14:00:00.000Z");
      expect((await listRequestsByMember(db(), "ana", NOW)).map((r) => r.status)).toEqual(["pending"]);
    });
  });

  describe("confirmRequest", () => {
    it("books the session as before: the row, then the event with the member as attendee, and drops the request", async () => {
      await enable("carla");
      await requestSession(deps(), ana, SLOT);
      expect(await confirmRequest(deps(), staff("carla", "admin"), await pendingId("ana"))).toEqual({ ok: true });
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
      expect(state.request).toBeNull();
      expect(await listRequestsByMember(db(), "ana", NOW)).toEqual([]);
    });

    it("closes the other pending requests for that time as unavailable; the member sees it and gets the slots back", async () => {
      await enable("carla");
      await requestSession(deps(), ana, SLOT);
      await requestSession(deps(), eva, SLOT);
      await confirmRequest(deps(), staff("carla", "admin"), await pendingId("ana"));
      const evaState = await bookingState(deps(), eva);
      expect(evaState.request).toMatchObject({ startAt: SLOT, status: "unavailable" });
      busy = [{ start: new Date(SLOT), end: new Date("2026-12-09T11:00:00Z") }];
      expect((await bookingState(deps(), eva)).slots.length).toBeGreaterThan(0);
      expect((await listForStaff(deps(), staff("carla", "admin"))).requests).toEqual([]);
    });

    it("closes the request as unavailable when Google shows the time busy, without creating an event", async () => {
      await enable("carla");
      await requestSession(deps(), ana, SLOT);
      busy = [{ start: new Date("2026-12-09T10:30:00Z"), end: new Date("2026-12-09T11:30:00Z") }];
      expect(await confirmRequest(deps(), staff("carla", "admin"), await pendingId("ana"))).toEqual({ ok: false, error: "slot_taken" });
      expect(calendar.insertEvent).not.toHaveBeenCalled();
      expect((await bookingState(deps(), ana)).request?.status).toBe("unavailable");
    });

    it("lets only one of two requests for the same time win when both are confirmed at once", async () => {
      await enable("carla");
      await requestSession(deps(), ana, SLOT);
      await requestSession(deps(), eva, SLOT);
      const ids = [await pendingId("ana"), await pendingId("eva")];
      const results = await Promise.all(ids.map((id) => confirmRequest(deps(), staff("carla", "admin"), id)));
      expect(results.filter((r) => r.ok)).toHaveLength(1);
      expect(results.filter((r) => !r.ok)).toEqual([{ ok: false, error: "slot_taken" }]);
      expect(calendar.insertEvent).toHaveBeenCalledTimes(1);
    });

    it("keeps the request pending and no row when Google fails, so it can be confirmed again", async () => {
      await enable("carla");
      await requestSession(deps(), ana, SLOT);
      const id = await pendingId("ana");
      calendar.insertEvent.mockRejectedValueOnce(new Error("boom"));
      expect(await confirmRequest(deps(), staff("carla", "admin"), id)).toEqual({ ok: false, error: "calendar_error" });
      expect(await listUpcomingByMember(db(), "ana", NOW)).toEqual([]);
      expect((await bookingState(deps(), ana)).request?.status).toBe("pending");
      expect(await confirmRequest(deps(), staff("carla", "admin"), id)).toEqual({ ok: true });
    });

    it("answers calendar_error when the recruiter's calendar is not connected", async () => {
      await enable("carla");
      await requestSession(deps(), ana, SLOT);
      connected.delete("carla");
      expect(await confirmRequest(deps(), staff("carla", "admin"), await pendingId("ana"))).toEqual({ ok: false, error: "calendar_error" });
    });

    it("refuses staff who may not manage the member, and unknown ids; answers gone once answered", async () => {
      await enable("carla");
      await requestSession(deps(), ana, SLOT);
      const id = await pendingId("ana");
      expect(await confirmRequest(deps(), staff("dario", "admin"), id)).toEqual({ ok: false, error: "forbidden" });
      expect(await confirmRequest(deps(), staff("carla", "admin"), 9999)).toEqual({ ok: false, error: "forbidden" });
      expect(await declineRequest(deps(), staff("dario", "admin"), id)).toEqual({ ok: false, error: "forbidden" });
      expect(await declineRequest(deps(), staff("owner2", "owner"), id)).toEqual({ ok: true });
      expect(await confirmRequest(deps(), staff("carla", "admin"), id)).toEqual({ ok: false, error: "gone" });
      expect(await declineRequest(deps(), staff("carla", "admin"), id)).toEqual({ ok: false, error: "gone" });
      expect(calendar.insertEvent).not.toHaveBeenCalled();
    });
  });

  describe("declineRequest and cancelRequest", () => {
    it("declining shows the member the answer and offers the slots again", async () => {
      await enable("carla");
      await requestSession(deps(), ana, SLOT);
      expect(await declineRequest(deps(), staff("carla", "admin"), await pendingId("ana"))).toEqual({ ok: true });
      const state = await bookingState(deps(), ana);
      expect(state.request).toMatchObject({ startAt: SLOT, status: "declined" });
      expect(state.slots.length).toBeGreaterThan(0);
    });

    it("lets a member withdraw only their own pending request", async () => {
      await enable("carla");
      await requestSession(deps(), ana, SLOT);
      const id = await pendingId("ana");
      expect(await cancelRequest(deps(), "eva", id)).toEqual({ ok: false, error: "forbidden" });
      expect(await cancelRequest(deps(), "ana", id)).toEqual({ ok: true });
      expect(await listRequestsByMember(db(), "ana", NOW)).toEqual([]);
      expect(await cancelRequest(deps(), "ana", id)).toEqual({ ok: false, error: "forbidden" });
    });
  });

  describe("cancel", () => {
    const booked = async () => {
      await enable("carla");
      await bookNow(ana, SLOT);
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
      await bookNow(ana, SLOT);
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
      await bookNow(ana, SLOT);
      connected.delete("carla");
      const listed = await listForStaff(deps(), staff("owner1", "owner"));
      expect(listed.sessions).toHaveLength(1);
      expect(listed.disconnected).toEqual(["carla"]);
      expect(await listUpcomingByMember(db(), "ana", NOW)).toHaveLength(1);
    });

    it("keeps a session when Google cannot be reached", async () => {
      await enable("carla");
      await bookNow(ana, SLOT);
      calendar.getEvent.mockRejectedValueOnce(new Error("offline"));
      expect((await listForStaff(deps(), staff("owner1", "owner"))).sessions).toHaveLength(1);
    });
  });

  describe("listForStaff", () => {
    it("shows an owner every upcoming session and an admin only the ones they hold", async () => {
      await enable("carla");
      await enable("owner1");
      await bookNow(ana, SLOT);
      await bookNow({ id: "beto", email: "beto@example.com", name: "beto" }, "2026-12-09T12:00:00.000Z");
      const all = await listForStaff(deps(), staff("owner2", "owner"));
      expect(all.sessions.map((s) => [s.member.id, s.recruiter.id])).toEqual([
        ["ana", "carla"],
        ["beto", "owner1"],
      ]);
      const mine = await listForStaff(deps(), staff("carla", "admin"));
      expect(mine.sessions.map((s) => s.member.id)).toEqual(["ana"]);
      expect((await listForStaff(deps(), staff("dario", "admin"))).sessions).toEqual([]);
    });

    it("lists pending requests, soonest first: all for an owner, an admin only the ones held with them", async () => {
      await enable("carla");
      await enable("owner1");
      await requestSession(deps(), eva, "2026-12-10T10:00:00.000Z");
      await requestSession(deps(), ana, SLOT);
      await requestSession(deps(), { id: "beto", email: "beto@example.com", name: "beto" }, "2026-12-09T12:00:00.000Z");
      const all = await listForStaff(deps(), staff("owner2", "owner"));
      expect(all.requests.map((r) => [r.member.id, r.recruiter.id, r.startAt])).toEqual([
        ["ana", "carla", SLOT],
        ["beto", "owner1", "2026-12-09T12:00:00.000Z"],
        ["eva", "carla", "2026-12-10T10:00:00.000Z"],
      ]);
      expect((await listForStaff(deps(), staff("carla", "admin"))).requests.map((r) => r.member.id)).toEqual(["ana", "eva"]);
      expect((await listForStaff(deps(), staff("dario", "admin"))).requests).toEqual([]);
    });
  });
});
