import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createDb, type DbHandle } from "@/shared/db/client";
import * as schema from "@/shared/db/schema";
import { testDatabaseUrl, truncateAllTables } from "@/shared/db/testing/test-db";
import { emptyAvailability } from "../domain/availability";
import type { BookingDeps } from "../application/booking-service";

type Staff = { session: { user: { id: string; email: string } }; role: "owner" | "admin" };
const staff = vi.hoisted(() => ({ current: null as null | Staff }));
const live = vi.hoisted(() => ({ current: null as unknown }));
const database = vi.hoisted(() => ({ current: null as unknown }));
vi.mock("@/features/auth/infrastructure/session", () => ({ requireStaffSession: async () => staff.current }));
vi.mock("@/shared/db/get-db", () => ({ getDb: () => database.current }));
vi.mock("../application/booking-deps", () => ({ liveDeps: () => live.current }));

import { cancelSession, confirmSessionRequest, declineSessionRequest, saveAvailability } from "./agenda-actions";
import { readSettings } from "./settings-repository";

const NOW = new Date("2026-12-08T12:00:00Z");

describe("agenda actions", () => {
  let handle: DbHandle;
  const db = () => handle.db;
  const deleteEvent = vi.fn(async () => undefined);
  const as = (id: string, role: Staff["role"]) => {
    staff.current = { session: { user: { id, email: `${id}@example.com` } }, role };
  };
  const valid = () => {
    const a = emptyAvailability();
    a.weekly[1] = [{ start: "09:00", end: "13:00" }];
    return a;
  };

  beforeAll(() => {
    handle = createDb(testDatabaseUrl());
    database.current = handle.db;
  });
  afterAll(async () => {
    await handle.close();
  });
  beforeEach(async () => {
    staff.current = null;
    deleteEvent.mockClear();
    live.current = {
      db: db(),
      now: () => NOW,
      ownerEmails: ["owner@example.com"],
      accessToken: async () => "token",
      calendar: { deleteEvent },
      newId: () => "req",
    } as unknown as BookingDeps;
    await truncateAllTables(db());
    const at = new Date("2026-11-01T10:00:00Z");
    await db()
      .insert(schema.user)
      .values(["ana", "owner", "carla", "dario"].map((id) => ({ id, name: id, email: `${id}@example.com`, emailVerified: true, createdAt: at, updatedAt: at })));
    await db().insert(schema.allowedEmails).values([
      { email: "ana@example.com", mentorEmail: "carla@example.com" },
      { email: "carla@example.com", role: "admin" },
      { email: "dario@example.com", role: "admin" },
    ]);
  });

  it("refuses a caller who is not staff", async () => {
    expect(await saveAvailability(valid())).toEqual({ ok: false, error: "forbidden" });
    expect(await cancelSession(1)).toEqual({ ok: false, error: "forbidden" });
    expect(await confirmSessionRequest(1)).toEqual({ ok: false, error: "forbidden" });
    expect(await declineSessionRequest(1)).toEqual({ ok: false, error: "forbidden" });
    expect(await readSettings(db(), "carla")).toBeNull();
  });

  it("saves the caller's own validated availability, never another user's", async () => {
    as("carla", "admin");
    const result = await saveAvailability({ ...valid(), userId: "dario" });
    expect(result).toEqual({ ok: true, availability: valid() });
    expect(await readSettings(db(), "carla")).toEqual(valid());
    expect(await readSettings(db(), "dario")).toBeNull();
  });

  it("answers the validation code and stores nothing for an invalid week", async () => {
    as("carla", "admin");
    const bad = valid();
    bad.weekly[1] = [{ start: "13:00", end: "09:00" }];
    expect(await saveAvailability(bad)).toEqual({ ok: false, error: "invalid_range" });
    expect(await saveAvailability({ ...valid(), slotMinutes: 20 })).toEqual({ ok: false, error: "invalid_slot" });
    expect(await saveAvailability(null)).toEqual({ ok: false, error: "invalid_range" });
    expect(await readSettings(db(), "carla")).toBeNull();
  });

  it("cancels sessions by the staff rules and refuses non-integer ids", async () => {
    const [{ insertId }] = await db()
      .insert(schema.appointments)
      .values({ memberId: "ana", staffUserId: "carla", startAt: new Date("2026-12-09T10:00:00Z"), endAt: new Date("2026-12-09T11:00:00Z"), googleEventId: "ev-1", meetUrl: "" });
    as("dario", "admin");
    expect(await cancelSession(insertId)).toEqual({ ok: false, error: "forbidden" });
    expect(await cancelSession("1" as never)).toEqual({ ok: false, error: "forbidden" });
    as("carla", "admin");
    expect(await cancelSession(insertId)).toEqual({ ok: true });
    expect(deleteEvent).toHaveBeenCalledWith("token", "ev-1");
    expect(await db().select().from(schema.appointments)).toEqual([]);
  });

  it("answers requests by the staff rules, refuses non-integer ids, and confirming books the session", async () => {
    const insertEvent = vi.fn(async () => ({ id: "ev-9", meetUrl: "https://meet.google.com/x" }));
    live.current = { ...(live.current as BookingDeps), calendar: { deleteEvent, insertEvent, queryBusy: async () => [], getEvent: async () => null } } as unknown as BookingDeps;
    const request = (memberId: string) =>
      db()
        .insert(schema.sessionRequests)
        .values({ memberId, staffUserId: "carla", startAt: new Date("2026-12-09T10:00:00Z"), endAt: new Date("2026-12-09T11:00:00Z") })
        .then(([r]) => r.insertId);
    const first = await request("ana");
    as("dario", "admin");
    expect(await confirmSessionRequest(first)).toEqual({ ok: false, error: "forbidden" });
    expect(await declineSessionRequest(first)).toEqual({ ok: false, error: "forbidden" });
    expect(await confirmSessionRequest(1.5)).toEqual({ ok: false, error: "forbidden" });
    as("carla", "admin");
    expect(await declineSessionRequest(first)).toEqual({ ok: true });
    expect(await confirmSessionRequest(first)).toEqual({ ok: false, error: "gone" });
    const second = await request("ana");
    expect(await confirmSessionRequest(second)).toEqual({ ok: true });
    expect(insertEvent).toHaveBeenCalledTimes(1);
    expect(await db().select({ eventId: schema.appointments.googleEventId }).from(schema.appointments)).toEqual([{ eventId: "ev-9" }]);
  });
});
