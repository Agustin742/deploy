import "server-only";
import { type FetchFn, GoogleError, googleFetch } from "./google-oauth";

const API = "https://www.googleapis.com/calendar/v3";

export interface BusyBlock {
  start: Date;
  end: Date;
}

export interface NewEvent {
  start: Date;
  end: Date;
  summary: string;
  description: string;
  attendeeEmail: string;
  /** Idempotency key for the Meet conference creation. */
  requestId: string;
}

export interface RemoteEvent {
  start: Date;
  end: Date;
  status: string;
}

const auth = (accessToken: string) => ({ authorization: `Bearer ${accessToken}` });

async function failure(response: Response, what: string): Promise<GoogleError> {
  const code = response.status === 401 ? "unauthorized" : "http_error";
  return new GoogleError(code, `Google Calendar ${what} answered ${response.status}`, response.status);
}

const eventUrl = (id: string) => `${API}/calendars/primary/events/${encodeURIComponent(id)}`;

/** Busy blocks of the connected user's primary calendar inside the window. */
export async function queryBusy(accessToken: string, from: Date, to: Date, fetchFn: FetchFn = fetch): Promise<BusyBlock[]> {
  const response = await googleFetch(fetchFn, `${API}/freeBusy`, {
    method: "POST",
    headers: { ...auth(accessToken), "content-type": "application/json" },
    body: JSON.stringify({ timeMin: from.toISOString(), timeMax: to.toISOString(), items: [{ id: "primary" }] }),
  });
  if (!response.ok) throw await failure(response, "freeBusy");
  const body = (await response.json().catch(() => null)) as {
    calendars?: { primary?: { busy?: Array<{ start: string; end: string }>; errors?: unknown[] } };
  } | null;
  const primary = body?.calendars?.primary;
  // Missing data must not read as "free": the caller would offer slots that may collide.
  if (!primary || (primary.errors && primary.errors.length > 0)) {
    throw new GoogleError("invalid_response", "Google freeBusy did not return the primary calendar");
  }
  return (primary.busy ?? []).map((block) => ({ start: new Date(block.start), end: new Date(block.end) }));
}

interface EventResource {
  id?: string;
  status?: string;
  hangoutLink?: string;
  start?: { dateTime?: string };
  end?: { dateTime?: string };
  conferenceData?: { entryPoints?: Array<{ entryPointType?: string; uri?: string }> };
}

/** Creates the event with a Meet link and emails the attendee (Google sends the invite). */
export async function insertEvent(
  accessToken: string,
  event: NewEvent,
  fetchFn: FetchFn = fetch,
): Promise<{ id: string; meetUrl: string }> {
  const response = await googleFetch(fetchFn, `${API}/calendars/primary/events?conferenceDataVersion=1&sendUpdates=all`, {
    method: "POST",
    headers: { ...auth(accessToken), "content-type": "application/json" },
    body: JSON.stringify({
      summary: event.summary,
      description: event.description,
      start: { dateTime: event.start.toISOString() },
      end: { dateTime: event.end.toISOString() },
      attendees: [{ email: event.attendeeEmail }],
      conferenceData: { createRequest: { requestId: event.requestId, conferenceSolutionKey: { type: "hangoutsMeet" } } },
    }),
  });
  if (!response.ok) throw await failure(response, "insert");
  const body = (await response.json().catch(() => null)) as EventResource | null;
  if (!body?.id) throw new GoogleError("invalid_response", "Google Calendar returned no event id");
  const video = body.conferenceData?.entryPoints?.find((entry) => entry.entryPointType === "video")?.uri;
  return { id: body.id, meetUrl: body.hangoutLink || video || "" };
}

/** The event as Google has it now, or null when it is gone or cancelled. */
export async function getEvent(accessToken: string, id: string, fetchFn: FetchFn = fetch): Promise<RemoteEvent | null> {
  const response = await googleFetch(fetchFn, eventUrl(id), { method: "GET", headers: auth(accessToken) });
  if (response.status === 404 || response.status === 410) return null;
  if (!response.ok) throw await failure(response, "get");
  const body = (await response.json().catch(() => null)) as EventResource | null;
  if (!body || body.status === "cancelled") return null;
  if (!body.start?.dateTime || !body.end?.dateTime) {
    throw new GoogleError("invalid_response", "Google Calendar event has no start or end time");
  }
  return { start: new Date(body.start.dateTime), end: new Date(body.end.dateTime), status: body.status ?? "confirmed" };
}

/** Deletes the event and notifies the attendees. An event already gone counts as deleted. */
export async function deleteEvent(accessToken: string, id: string, fetchFn: FetchFn = fetch): Promise<void> {
  const response = await googleFetch(fetchFn, `${eventUrl(id)}?sendUpdates=all`, { method: "DELETE", headers: auth(accessToken) });
  if (response.status === 404 || response.status === 410) return;
  if (!response.ok) throw await failure(response, "delete");
}
