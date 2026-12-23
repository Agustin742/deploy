import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createDb, type DbHandle } from "@/shared/db/client";
import * as schema from "@/shared/db/schema";
import { testDatabaseUrl, truncateAllTables } from "@/shared/db/testing/test-db";
import { emptyAvailability } from "../domain/availability";
import type { BookingDeps } from "../application/booking-service";

type Access = { state: "allowed"; role: "member" | "admin" | "owner"; session: { user: { id: string; email: string; name: string } } } | { state: "anonymous" };
const access = vi.hoisted(() => ({ current: { state: "anonymous" } as unknown }));
const live = vi.hoisted(() => ({ current: null as unknown }));
vi.mock("@/features/auth/infrastructure/session", () => ({ getAccess: async () => access.current }));
const checkout = vi.hoisted(() => vi.fn());
vi.mock("@/features/payments/infrastructure/open-checkout", () => ({ openCheckout: checkout }));
vi.mock("../application/booking-deps", () => ({ liveDeps: () => live.current }));

import { insertAppointment, listUpcomingByMember } from "./appointments-repository";
import { bookSession, cancelMyRequest, cancelMySession, getMyBooking, payMySession } from "./booking-actions";
import { listRequestsByMember } from "./requests-repository";
import { saveSettings } from "./settings-repository";

const NOW = new Date("2026-12-08T12:00:00Z");
const SLOT = "2026-12-09T10:00:00.000Z";

describe("member booking actions", () => {
  let handle: DbHandle;
  const db = () => handle.db;
  let calendar: Record<"queryBusy" | "insertEvent" | "getEvent" | "deleteEvent", ReturnType<typeof vi.fn>>;

  const signIn = (id: string, role: "member" | "admin" | "owner" = "member") => {
    access.current = { state: "allowed", role, session: { user: { id, email: `${id}@example.com`, name: id } } } satisfies Access;
  };

  beforeAll(() => {
    handle = createDb(testDatabaseUrl());
  });
  afterAll(async () => {
    await handle.close();
  });
  beforeEach(async () => {
    access.current = { state: "anonymous" };
    calendar = {
      queryBusy: vi.fn(async () => []),
      insertEvent: vi.fn(async () => ({ id: "ev-1", meetUrl: "https://meet.google.com/x" })),
      getEvent: vi.fn(async () => ({ start: new Date(SLOT), end: new Date("2026-12-09T11:00:00Z"), status: "confirmed" })),
      deleteEvent: vi.fn(async () => undefined),
    };
    live.current = {
      db: db(),
      now: () => NOW,
      ownerEmails: [],
      accessToken: async () => "token",
      calendar,
      newId: () => "req",
    } as unknown as BookingDeps;
    await truncateAllTables(db());
    const at = new Date("2026-11-01T10:00:00Z");
    await db()
      .insert(schema.user)
      .values(["ana", "beto", "carla"].map((id) => ({ id, name: id, email: `${id}@example.com`, emailVerified: true, createdAt: at, updatedAt: at })));
    await db().insert(schema.allowedEmails).values([
      { email: "ana@example.com", mentorEmail: "carla@example.com" },
      { email: "beto@example.com", mentorEmail: "carla@example.com" },
      { email: "carla@example.com", role: "admin" },
    ]);
    await db().insert(schema.calendarConnections).values({ userId: "carla", googleEmail: "c@gmail.com", refreshToken: "x", scopes: "s" });
    const open = emptyAvailability();
    open.timezone = "UTC";
    open.slotMinutes = 60;
    for (const day of [0, 1, 2, 3, 4, 5, 6] as const) open.weekly[day] = [{ start: "00:00", end: "24:00" }];
    await saveSettings(db(), "carla", open);
  });

  it("refuses a caller who is signed out or is not a member, and writes nothing", async () => {
    expect(await getMyBooking()).toEqual({ ok: false, error: "forbidden" });
    expect(await bookSession(SLOT)).toEqual({ ok: false, error: "forbidden" });
    signIn("carla", "admin");
    expect(await bookSession(SLOT)).toEqual({ ok: false, error: "forbidden" });
    expect(await cancelMySession(1)).toEqual({ ok: false, error: "forbidden" });
    expect(await cancelMyRequest(1)).toEqual({ ok: false, error: "forbidden" });
    expect(calendar.insertEvent).not.toHaveBeenCalled();
    expect(await db().select().from(schema.appointments)).toEqual([]);
    expect(await db().select().from(schema.sessionRequests)).toEqual([]);
  });

  it("sends a pending request for the signed-in member and answers with their fresh booking; nothing is booked yet", async () => {
    signIn("ana");
    const before = await getMyBooking();
    expect(before.ok && before.booking.slots.length > 0).toBe(true);
    const result = await bookSession(SLOT);
    expect(result.ok && result.booking.request).toMatchObject({ startAt: SLOT, status: "pending" });
    expect(result.ok && result.booking.next).toBeNull();
    expect(result.ok && result.booking.slots).toEqual([]);
    expect(await listUpcomingByMember(db(), "ana", NOW)).toEqual([]);
    expect(calendar.insertEvent).not.toHaveBeenCalled();
  });

  it("treats the start as untrusted input", async () => {
    signIn("ana");
    expect(await bookSession(42 as never)).toEqual({ ok: false, error: "invalid_start" });
    expect(await bookSession("tomorrow-ish")).toEqual({ ok: false, error: "invalid_start" });
    expect(await cancelMySession("1" as never)).toEqual({ ok: false, error: "forbidden" });
    expect(await cancelMySession(1.5)).toEqual({ ok: false, error: "forbidden" });
    expect(calendar.insertEvent).not.toHaveBeenCalled();
  });

  it("lets two members ask for the same time, and reports a time Google shows busy", async () => {
    signIn("ana");
    await bookSession(SLOT);
    signIn("beto");
    expect(await bookSession(SLOT)).toMatchObject({ ok: true });
    calendar.queryBusy.mockResolvedValue([{ start: new Date("2026-12-09T14:00:00Z"), end: new Date("2026-12-09T15:00:00Z") }]);
    signIn("ana");
    await cancelMyRequest((await listRequestsByMember(db(), "ana", NOW))[0].id);
    expect(await bookSession("2026-12-09T14:00:00.000Z")).toMatchObject({ ok: false, error: "slot_taken" });
  });

  it("withdraws only the caller's own request", async () => {
    signIn("ana");
    await bookSession(SLOT);
    const [request] = await listRequestsByMember(db(), "ana", NOW);
    signIn("beto");
    expect(await cancelMyRequest(request.id)).toEqual({ ok: false, error: "forbidden" });
    signIn("ana");
    const result = await cancelMyRequest(request.id);
    expect(result.ok && result.booking.request).toBeNull();
    expect(result.ok && result.booking.slots.length).toBeGreaterThan(0);
  });

  it("cancels only the caller's own session", async () => {
    signIn("ana");
    await insertAppointment(db(), { memberId: "ana", staffUserId: "carla", startAt: new Date(SLOT), endAt: new Date("2026-12-09T11:00:00Z"), googleEventId: "ev-1", meetUrl: "" });
    const [row] = await listUpcomingByMember(db(), "ana", NOW);
    signIn("beto");
    expect(await cancelMySession(row.id)).toEqual({ ok: false, error: "forbidden" });
    signIn("ana");
    const result = await cancelMySession(row.id);
    expect(result.ok && result.booking.next).toBeNull();
    expect(await listUpcomingByMember(db(), "ana", NOW)).toEqual([]);
  });

  it("answers failed, not a stack trace, when the service throws", async () => {
    signIn("ana");
    calendar.queryBusy.mockRejectedValue(new Error("Google is down"));
    expect(await getMyBooking()).toEqual({ ok: false, error: "failed" });
  });

  it("opens the payment only for a founders' member with a time asked for, always with their own email", async () => {
    checkout.mockReset().mockResolvedValue({ ok: true, url: "https://mp.example/pay" });
    expect(await payMySession()).toEqual({ ok: false, error: "forbidden" });
    signIn("ana");
    await bookSession(SLOT);
    expect(await payMySession()).toEqual({ ok: false, error: "payment_failed" });
    Object.assign(live.current as BookingDeps, { ownerEmails: ["carla@example.com"], sessionPrice: 51_000 });
    expect(await payMySession()).toEqual({ ok: true, url: "https://mp.example/pay" });
    expect(checkout).toHaveBeenCalledTimes(1);
    expect(checkout.mock.calls[0][0]).toEqual({ planId: "session", email: "ana@example.com", payerEmail: "ana@example.com" });
  });
});
