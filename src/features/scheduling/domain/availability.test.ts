import { describe, expect, it } from "vitest";
import {
  DEFAULT_TIMEZONE,
  emptyAvailability,
  hasHours,
  validateAvailability,
  type Availability,
} from "./availability";

function valid(overrides: Partial<Availability> = {}): Availability {
  return { ...emptyAvailability(), ...overrides };
}

describe("emptyAvailability", () => {
  it("has no hours, 45 minutes and the default time zone", () => {
    const a = emptyAvailability();
    expect(a.slotMinutes).toBe(45);
    expect(a.timezone).toBe(DEFAULT_TIMEZONE);
    expect(hasHours(a)).toBe(false);
    expect(Object.keys(a.weekly)).toHaveLength(7);
  });
});

describe("validateAvailability", () => {
  it("accepts and normalizes (sorts) ranges", () => {
    const input = valid();
    input.weekly[1] = [
      { start: "14:00", end: "18:00" },
      { start: "09:00", end: "12:00" },
    ];
    const result = validateAvailability(JSON.parse(JSON.stringify(input)));
    expect(typeof result).toBe("object");
    const a = result as Availability;
    expect(a.weekly[1]).toEqual([
      { start: "09:00", end: "12:00" },
      { start: "14:00", end: "18:00" },
    ]);
    expect(hasHours(a)).toBe(true);
  });

  it("allows 24:00 only as an end", () => {
    const ok = valid();
    ok.weekly[2] = [{ start: "20:00", end: "24:00" }];
    expect(typeof validateAvailability(ok)).toBe("object");
    const bad = valid();
    bad.weekly[2] = [{ start: "24:00", end: "24:00" }];
    expect(validateAvailability(bad)).toBe("invalid_range");
  });

  it("rejects an invalid time zone", () => {
    expect(validateAvailability(valid({ timezone: "Mars/Olympus" }))).toBe("invalid_timezone");
    expect(validateAvailability({ ...valid(), timezone: 5 })).toBe("invalid_timezone");
  });

  it("rejects an invalid slot length", () => {
    expect(validateAvailability({ ...valid(), slotMinutes: 20 })).toBe("invalid_slot");
  });

  it("rejects malformed, reversed and empty ranges", () => {
    for (const range of [
      { start: "9:00", end: "12:00" },
      { start: "12:00", end: "09:00" },
      { start: "10:00", end: "10:00" },
      { start: "09:60", end: "12:00" },
      { start: "09:00", end: "25:00" },
      { start: 9, end: 12 },
    ]) {
      const a = valid();
      a.weekly[3] = [range as never];
      expect(validateAvailability(a)).toBe("invalid_range");
    }
  });

  it("rejects overlapping ranges but allows touching ones", () => {
    const overlap = valid();
    overlap.weekly[4] = [
      { start: "09:00", end: "12:00" },
      { start: "11:00", end: "13:00" },
    ];
    expect(validateAvailability(overlap)).toBe("overlapping_ranges");
    const touching = valid();
    touching.weekly[4] = [
      { start: "09:00", end: "12:00" },
      { start: "12:00", end: "13:00" },
    ];
    expect(typeof validateAvailability(touching)).toBe("object");
  });

  it("rejects more than 6 ranges in a day", () => {
    const a = valid();
    a.weekly[5] = Array.from({ length: 7 }, (_, i) => ({
      start: `${String(i * 3).padStart(2, "0")}:00`,
      end: `${String(i * 3 + 1).padStart(2, "0")}:00`,
    }));
    expect(validateAvailability(a)).toBe("invalid_range");
  });

  it("rejects missing weekdays and non-objects", () => {
    const a = valid();
    delete (a.weekly as Partial<Record<number, unknown>>)[6];
    expect(validateAvailability(a)).toBe("invalid_range");
    expect(validateAvailability(null)).toBe("invalid_range");
    expect(validateAvailability("x")).toBe("invalid_range");
  });
});
