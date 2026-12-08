import { describe, expect, it } from "vitest";
import { emptyAvailability, type Availability, type Weekday } from "./availability";
import { freeSlots, isSlotOffered, zonedTimeToUtc } from "./slots";

function avail(days: Partial<Record<Weekday, [string, string][]>>, over: Partial<Availability> = {}): Availability {
  const a = { ...emptyAvailability(), ...over };
  for (const [d, ranges] of Object.entries(days)) {
    a.weekly[Number(d) as Weekday] = ranges.map(([start, end]) => ({ start, end }));
  }
  return a;
}

const iso = (d: Date) => d.toISOString();
const AR = "America/Argentina/Buenos_Aires";

describe("zonedTimeToUtc", () => {
  it("converts a fixed-offset zone", () => {
    expect(iso(zonedTimeToUtc(2026, 3, 2, 9, 0, AR)!)).toBe("2026-03-02T12:00:00.000Z");
  });

  it("handles DST in Santiago (summer UTC-3, winter UTC-4)", () => {
    expect(iso(zonedTimeToUtc(2026, 1, 15, 10, 0, "America/Santiago")!)).toBe("2026-01-15T13:00:00.000Z");
    expect(iso(zonedTimeToUtc(2026, 7, 15, 10, 0, "America/Santiago")!)).toBe("2026-07-15T14:00:00.000Z");
  });

  it("handles Madrid across the March 2026 transition (29th, 02:00 -> 03:00)", () => {
    expect(iso(zonedTimeToUtc(2026, 3, 28, 10, 0, "Europe/Madrid")!)).toBe("2026-03-28T09:00:00.000Z");
    expect(iso(zonedTimeToUtc(2026, 3, 29, 10, 0, "Europe/Madrid")!)).toBe("2026-03-29T08:00:00.000Z");
  });

  it("returns null for a nonexistent local time (spring-forward gap)", () => {
    expect(zonedTimeToUtc(2026, 3, 29, 2, 30, "Europe/Madrid")).toBeNull();
  });

  it("takes the first occurrence of an ambiguous local time", () => {
    // Madrid 2026-10-25 02:30 happens twice; first is CEST (UTC+2) = 00:30Z.
    expect(iso(zonedTimeToUtc(2026, 10, 25, 2, 30, "Europe/Madrid")!)).toBe("2026-10-25T00:30:00.000Z");
  });
});

describe("freeSlots", () => {
  // 2026-03-02 is a Monday.
  const now = new Date("2026-03-02T00:00:00Z"); // Sunday 21:00 in Buenos Aires (Monday is tomorrow)

  it("generates slots in Argentina time for a Monday", () => {
    const slots = freeSlots(avail({ 1: [["09:00", "11:00"]] }, { slotMinutes: 60 }), [], now, { windowDays: 1 });
    expect(slots.map((s) => iso(s.start))).toEqual(["2026-03-02T12:00:00.000Z", "2026-03-02T13:00:00.000Z"]);
    expect(iso(slots[0].end)).toBe("2026-03-02T13:00:00.000Z");
  });

  it("skips a slot that does not fit at the range end", () => {
    const slots = freeSlots(avail({ 1: [["09:00", "10:30"]] }, { slotMinutes: 45 }), [], now, { windowDays: 1 });
    expect(slots).toHaveLength(2);
    expect(iso(slots[1].start)).toBe("2026-03-02T12:45:00.000Z");
  });

  it("drops slots before the minimum notice", () => {
    const n = new Date("2026-03-02T11:00:00Z"); // 08:00 AR
    const slots = freeSlots(avail({ 1: [["09:00", "11:00"]], 2: [["09:00", "10:00"]] }, { slotMinutes: 60 }), [], n, {
      windowDays: 1,
      minNoticeHours: 2,
    });
    // cutoff 13:00Z -> 10:00 AR slot (13:00Z) stays (not strictly before), 09:00 dropped
    expect(slots.map((s) => iso(s.start))).toEqual(["2026-03-02T13:00:00.000Z", "2026-03-03T12:00:00.000Z"]);
  });

  it("removes slots overlapping busy but not touching ones", () => {
    const a = avail({ 1: [["09:00", "12:00"]] }, { slotMinutes: 60 });
    const busy = [{ start: new Date("2026-03-02T13:00:00Z"), end: new Date("2026-03-02T14:00:00Z") }];
    const slots = freeSlots(a, busy, now, { windowDays: 1 });
    expect(slots.map((s) => iso(s.start))).toEqual(["2026-03-02T12:00:00.000Z", "2026-03-02T14:00:00.000Z"]);
  });

  it("partially overlapping busy removes the slot", () => {
    const a = avail({ 1: [["09:00", "10:00"]] }, { slotMinutes: 60 });
    const busy = [{ start: new Date("2026-03-02T12:30:00Z"), end: new Date("2026-03-02T12:40:00Z") }];
    expect(freeSlots(a, busy, now, { windowDays: 1 })).toEqual([]);
  });

  it("uses the recruiter's weekday near midnight UTC", () => {
    // 2026-03-03T01:00Z is still Monday 22:00 in Buenos Aires.
    const n = new Date("2026-03-03T01:00:00Z");
    const a = avail({ 1: [["22:30", "23:30"]], 2: [] }, { slotMinutes: 30 });
    const slots = freeSlots(a, [], n, { windowDays: 0, minNoticeHours: 0 });
    expect(slots.map((s) => iso(s.start))).toEqual(["2026-03-03T01:30:00.000Z", "2026-03-03T02:00:00.000Z"]);
  });

  it("produces correct UTC instants across the Madrid DST change", () => {
    const a = avail({ 6: [["10:00", "11:00"]], 0: [["10:00", "11:00"]] }, { timezone: "Europe/Madrid", slotMinutes: 60 });
    const n = new Date("2026-03-27T00:00:00Z");
    const slots = freeSlots(a, [], n, { windowDays: 3, minNoticeHours: 0 });
    expect(slots.map((s) => iso(s.start))).toEqual(["2026-03-28T09:00:00.000Z", "2026-03-29T08:00:00.000Z"]);
  });

  it("skips slots in a spring-forward gap", () => {
    const a = avail({ 0: [["02:00", "04:00"]] }, { timezone: "Europe/Madrid", slotMinutes: 30 });
    const n = new Date("2026-03-28T12:00:00Z");
    const slots = freeSlots(a, [], n, { windowDays: 1, minNoticeHours: 0 });
    // 02:00-02:59 local do not exist on 2026-03-29; 03:00 CEST = 01:00Z.
    expect(slots.map((s) => iso(s.start))).toEqual([
      "2026-03-29T01:00:00.000Z",
      "2026-03-29T01:30:00.000Z",
    ]);
  });

  it("returns nothing for an empty week and defaults to a 14-day window", () => {
    expect(freeSlots(emptyAvailability(), [], now)).toEqual([]);
    const every = avail({ 0: [["10:00", "11:00"]], 1: [["10:00", "11:00"]], 2: [["10:00", "11:00"]], 3: [["10:00", "11:00"]], 4: [["10:00", "11:00"]], 5: [["10:00", "11:00"]], 6: [["10:00", "11:00"]] }, { slotMinutes: 60 });
    const days = new Set(freeSlots(every, [], now).map((s) => iso(s.start).slice(0, 10)));
    expect(days.size).toBe(14);
  });
});

describe("isSlotOffered", () => {
  const now = new Date("2026-03-02T00:00:00Z");
  const a = avail({ 1: [["09:00", "11:00"]] }, { slotMinutes: 60 });

  it("returns the slot when offered", () => {
    const s = isSlotOffered(a, [], now, new Date("2026-03-02T13:00:00Z"));
    expect(s && iso(s.end)).toBe("2026-03-02T14:00:00.000Z");
  });

  it("returns null when misaligned, busy, or outside hours", () => {
    expect(isSlotOffered(a, [], now, new Date("2026-03-02T13:15:00Z"))).toBeNull();
    const busy = [{ start: new Date("2026-03-02T13:00:00Z"), end: new Date("2026-03-02T14:00:00Z") }];
    expect(isSlotOffered(a, busy, now, new Date("2026-03-02T13:00:00Z"))).toBeNull();
    expect(isSlotOffered(a, [], now, new Date("2026-03-02T20:00:00Z"))).toBeNull();
  });
});
