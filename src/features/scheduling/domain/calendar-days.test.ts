import { describe, expect, it } from "vitest";
import { calendarWeeks, zonedDayKey } from "./calendar-days";

const AR = "America/Argentina/Buenos_Aires";

describe("zonedDayKey", () => {
  it("is the calendar day in the given zone, not in UTC", () => {
    expect(zonedDayKey(new Date("2026-12-10T02:00:00Z"), AR)).toBe("2026-12-09");
    expect(zonedDayKey(new Date("2026-12-10T03:00:00Z"), AR)).toBe("2026-12-10");
  });
});

describe("calendarWeeks", () => {
  // Tuesday 8 Dec 2026, 10:00 in Buenos Aires.
  const now = new Date("2026-12-08T13:00:00Z");

  it("starts on the Monday of this week and covers the booking window in whole weeks", () => {
    const weeks = calendarWeeks(now, AR, 14);
    expect(weeks).toHaveLength(3);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks[0][0]).toMatchObject({ key: "2026-12-07", day: 7, weekday: 1, isPast: true, isToday: false, inWindow: false });
    expect(weeks[0][1]).toMatchObject({ key: "2026-12-08", isToday: true, isPast: false, inWindow: true });
    expect(weeks[2][6]).toMatchObject({ key: "2026-12-27", weekday: 0 });
  });

  it("marks only today through today + window as bookable", () => {
    const days = calendarWeeks(now, AR, 14).flat();
    expect(days.filter((d) => d.inWindow).map((d) => d.key)).toEqual(
      Array.from({ length: 15 }, (_, i) => `2026-12-${String(8 + i).padStart(2, "0")}`),
    );
  });

  it("uses the recruiter's zone for today near midnight UTC", () => {
    // 02:00 UTC on the 14th is still Sunday the 13th in Buenos Aires.
    const [first] = calendarWeeks(new Date("2026-12-14T02:00:00Z"), AR, 0);
    expect(first.find((d) => d.isToday)?.key).toBe("2026-12-13");
    expect(first[0].key).toBe("2026-12-07");
  });

  it("crosses a month boundary", () => {
    const days = calendarWeeks(new Date("2026-12-30T13:00:00Z"), AR, 3).flat();
    expect(days.map((d) => d.key)).toContain("2027-01-02");
    expect(days.find((d) => d.key === "2027-01-01")).toMatchObject({ day: 1, month: 1 });
  });
});
