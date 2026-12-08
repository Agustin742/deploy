import { describe, expect, it, vi } from "vitest";
import { GoogleError } from "./google-oauth";
import { deleteEvent, getEvent, insertEvent, queryBusy } from "./google-calendar";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const call = (fn: ReturnType<typeof vi.fn>, i = 0) => fn.mock.calls[i] as unknown as [string, RequestInit];

describe("queryBusy", () => {
  it("posts the window for the primary calendar and parses busy blocks", async () => {
    const fetchFn = vi.fn(async () =>
      json({ calendars: { primary: { busy: [{ start: "2026-12-02T12:00:00Z", end: "2026-12-02T13:00:00Z" }] } } }),
    );
    const from = new Date("2026-12-02T00:00:00Z");
    const to = new Date("2026-12-16T00:00:00Z");
    const busy = await queryBusy("tok", from, to, fetchFn);
    expect(busy).toEqual([{ start: new Date("2026-12-02T12:00:00Z"), end: new Date("2026-12-02T13:00:00Z") }]);
    const [url, init] = call(fetchFn);
    expect(url).toBe("https://www.googleapis.com/calendar/v3/freeBusy");
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer tok");
    expect(JSON.parse(init.body as string)).toEqual({
      timeMin: from.toISOString(),
      timeMax: to.toISOString(),
      items: [{ id: "primary" }],
    });
  });

  it("fails closed when Google reports an error for the calendar", async () => {
    const fetchFn = vi.fn(async () => json({ calendars: { primary: { errors: [{ reason: "notFound" }], busy: [] } } }));
    await expect(queryBusy("tok", new Date(), new Date(), fetchFn)).rejects.toBeInstanceOf(GoogleError);
  });

  it("maps a 401 to unauthorized", async () => {
    const fetchFn = vi.fn(async () => json({ error: { message: "expired" } }, 401));
    await expect(queryBusy("tok", new Date(), new Date(), fetchFn)).rejects.toMatchObject({ code: "unauthorized" });
  });
});

describe("insertEvent", () => {
  const input = {
    start: new Date("2026-12-02T15:00:00Z"),
    end: new Date("2026-12-02T15:45:00Z"),
    summary: "Mentoring",
    description: "Notes",
    attendeeEmail: "member@example.com",
    requestId: "req-1",
  };

  it("creates a Meet event, invites the attendee and returns id and link", async () => {
    const fetchFn = vi.fn(async () => json({ id: "evt1", hangoutLink: "https://meet.google.com/abc-defg-hij" }));
    const result = await insertEvent("tok", input, fetchFn);
    expect(result).toEqual({ id: "evt1", meetUrl: "https://meet.google.com/abc-defg-hij" });
    const [url, init] = call(fetchFn);
    const parsed = new URL(url);
    expect(parsed.pathname).toBe("/calendar/v3/calendars/primary/events");
    expect(parsed.searchParams.get("conferenceDataVersion")).toBe("1");
    expect(parsed.searchParams.get("sendUpdates")).toBe("all");
    const body = JSON.parse(init.body as string);
    expect(body.summary).toBe("Mentoring");
    expect(body.start.dateTime).toBe("2026-12-02T15:00:00.000Z");
    expect(body.end.dateTime).toBe("2026-12-02T15:45:00.000Z");
    expect(body.attendees).toEqual([{ email: "member@example.com" }]);
    expect(body.conferenceData.createRequest).toEqual({
      requestId: "req-1",
      conferenceSolutionKey: { type: "hangoutsMeet" },
    });
  });

  it("falls back to the video entry point, then to an empty link", async () => {
    const withEntry = vi.fn(async () =>
      json({ id: "e", conferenceData: { entryPoints: [{ entryPointType: "phone", uri: "tel:1" }, { entryPointType: "video", uri: "https://meet.google.com/x" }] } }),
    );
    expect((await insertEvent("tok", input, withEntry)).meetUrl).toBe("https://meet.google.com/x");
    const none = vi.fn(async () => json({ id: "e" }));
    expect((await insertEvent("tok", input, none)).meetUrl).toBe("");
  });
});

describe("getEvent", () => {
  it("returns times and status", async () => {
    const fetchFn = vi.fn(async () =>
      json({ status: "confirmed", start: { dateTime: "2026-12-02T15:00:00-03:00" }, end: { dateTime: "2026-12-02T15:45:00-03:00" } }),
    );
    expect(await getEvent("tok", "evt1", fetchFn)).toEqual({
      start: new Date("2026-12-02T18:00:00Z"),
      end: new Date("2026-12-02T18:45:00Z"),
      status: "confirmed",
    });
    expect(call(fetchFn)[0]).toBe("https://www.googleapis.com/calendar/v3/calendars/primary/events/evt1");
  });

  it("returns null on 404, 410 and cancelled events", async () => {
    expect(await getEvent("tok", "e", vi.fn(async () => json({}, 404)))).toBeNull();
    expect(await getEvent("tok", "e", vi.fn(async () => json({}, 410)))).toBeNull();
    expect(
      await getEvent("tok", "e", vi.fn(async () => json({ status: "cancelled", start: {}, end: {} }))),
    ).toBeNull();
  });

  it("encodes the event id", async () => {
    const fetchFn = vi.fn(async () => json({}, 404));
    await getEvent("tok", "a/b", fetchFn);
    expect(call(fetchFn)[0]).toContain("/events/a%2Fb");
  });
});

describe("deleteEvent", () => {
  it("deletes with sendUpdates=all", async () => {
    const fetchFn = vi.fn(async () => new Response(null, { status: 204 }));
    await deleteEvent("tok", "evt1", fetchFn);
    const [url, init] = call(fetchFn);
    expect(init.method).toBe("DELETE");
    expect(new URL(url).searchParams.get("sendUpdates")).toBe("all");
  });

  it("treats 404 and 410 as already deleted", async () => {
    await expect(deleteEvent("tok", "e", vi.fn(async () => json({}, 404)))).resolves.toBeUndefined();
    await expect(deleteEvent("tok", "e", vi.fn(async () => json({}, 410)))).resolves.toBeUndefined();
  });

  it("throws on other failures", async () => {
    await expect(deleteEvent("tok", "e", vi.fn(async () => json({}, 500)))).rejects.toBeInstanceOf(GoogleError);
  });
});
