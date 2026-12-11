import { describe, expect, it } from "vitest";
import { digestKey, planDigest, todayIn } from "./digest";
import type { Reminder } from "./rules";

const reminder = (over: Partial<Reminder> = {}): Reminder => ({
  kind: "reply",
  appId: "a1",
  empresa: "Globant",
  puesto: "Frontend",
  estado: "Postulado",
  days: 7,
  ...over,
});

describe("digestKey", () => {
  it("names the question by kind, application and interview", () => {
    expect(digestKey(reminder())).toBe("reply:a1:");
    expect(digestKey(reminder({ kind: "interview", interviewId: "i9" }))).toBe("interview:a1:i9");
  });
});

describe("planDigest", () => {
  const today = "2026-12-11";

  it("sends the first email when there are pending questions", () => {
    expect(planDigest({ reminders: [reminder()], last: null, today })).toEqual({ send: true, keys: ["reply:a1:"] });
  });

  it("sends nothing without pending questions", () => {
    expect(planDigest({ reminders: [], last: null, today })).toEqual({ send: false });
  });

  it("sends nothing to a member who unsubscribed", () => {
    const last = { sentOn: "2026-12-01", keys: [], unsubscribed: true };
    expect(planDigest({ reminders: [reminder()], last, today })).toEqual({ send: false });
  });

  it("sends at most one email per day", () => {
    const last = { sentOn: today, keys: [], unsubscribed: false };
    expect(planDigest({ reminders: [reminder()], last, today })).toEqual({ send: false });
  });

  it("does not repeat an email whose questions were all in the last one", () => {
    const last = { sentOn: "2026-12-10", keys: ["reply:a1:", "apply:a2:"], unsubscribed: false };
    expect(planDigest({ reminders: [reminder()], last, today })).toEqual({ send: false });
  });

  it("sends again when a question was not in the last email, listing every pending one", () => {
    const last = { sentOn: "2026-12-10", keys: ["reply:a1:"], unsubscribed: false };
    const next = reminder({ kind: "nudge", appId: "a2" });
    expect(planDigest({ reminders: [reminder(), next], last, today })).toEqual({
      send: true,
      keys: ["reply:a1:", "nudge:a2:"],
    });
  });
});

describe("todayIn", () => {
  it("gives the calendar day in the time zone, not the server's", () => {
    // 01:30 UTC on the 12th is still the 11th in Buenos Aires (UTC-3).
    expect(todayIn("America/Argentina/Buenos_Aires", new Date("2026-12-12T01:30:00Z"))).toBe("2026-12-11");
    expect(todayIn("America/Argentina/Buenos_Aires", new Date("2026-12-12T03:30:00Z"))).toBe("2026-12-12");
  });
});
