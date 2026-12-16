"use server";

import { requireAllowedSession, requireOwnerSession } from "@/features/auth/infrastructure/session";
import type { Database } from "@/shared/db/client";
import { getDb } from "@/shared/db/get-db";
import { jpegData } from "@/shared/lib/jpeg";
import { checkEvent, eventsToday, type EventFields, type EventView, type MyEventView } from "../domain/event";
import { deleteEvent, insertEvent, listEvents, listEventsFor, setAttendance, updateEvent, type ImageChange } from "./events-repository";

export type EventError = "unauthorized" | "invalid" | "invalid_image" | "not_found" | "failed";
export type EventsResult<T extends EventView = EventView> = { ok: true; events: T[] } | { ok: false; error: EventError };

/** What the owner's form sends. `image` is a JPEG data URL, `null` to remove it, or left out to keep it. */
export interface SaveEventInput extends EventFields {
  id?: number;
  image?: string | null;
}

const isId = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v > 0;

/** Owner only: runs the change and answers with the fresh list. The role comes from the session, never from arguments. */
async function asOwner(run: (db: Database) => Promise<EventError | void>): Promise<EventsResult> {
  if (!(await requireOwnerSession())) return { ok: false, error: "unauthorized" };
  try {
    const db = getDb();
    const error = await run(db);
    if (error) return { ok: false, error };
    return { ok: true, events: await listEvents(db, eventsToday()) };
  } catch (error) {
    console.error("Event action failed", error);
    return { ok: false, error: "failed" };
  }
}

/** Publishes a new event, or saves the changes of the one with `id`. */
export async function saveEvent(input: SaveEventInput): Promise<EventsResult> {
  return asOwner(async (db) => {
    const { fields, issues } = checkEvent(input, eventsToday());
    if (Object.keys(issues).length) return "invalid";
    let image: ImageChange = input.image === null ? null : undefined;
    if (input.image != null) {
      const data = jpegData(input.image);
      if (!data) return "invalid_image";
      image = data;
    }
    if (input.id === undefined) return insertEvent(db, fields, image);
    if (!isId(input.id) || !(await updateEvent(db, input.id, fields, image))) return "not_found";
  });
}

/** Puts the frog on an event, or takes it off. */
export async function setHostGoing(id: number, going: boolean): Promise<EventsResult> {
  return asOwner(async (db) => {
    if (!isId(id) || !(await updateEvent(db, id, { hostGoing: going === true }))) return "not_found";
  });
}

export async function removeEvent(id: number): Promise<EventsResult> {
  return asOwner(async (db) => (isId(id) ? deleteEvent(db, id) : "not_found"));
}

/** The events with the signed-in person's answers (members and admins). */
export async function loadEvents(): Promise<EventsResult<MyEventView>> {
  const session = await requireAllowedSession();
  if (!session) return { ok: false, error: "unauthorized" };
  try {
    return { ok: true, events: await listEventsFor(getDb(), eventsToday(), session.user.id) };
  } catch (error) {
    console.error("Loading events failed", error);
    return { ok: false, error: "failed" };
  }
}

/** "Voy", or the same button again to take it back. */
export async function setGoing(id: number, going: boolean): Promise<EventsResult<MyEventView>> {
  const session = await requireAllowedSession();
  if (!session) return { ok: false, error: "unauthorized" };
  if (!isId(id)) return { ok: false, error: "not_found" };
  try {
    const db = getDb();
    const today = eventsToday();
    if (!(await setAttendance(db, { eventId: id, userId: session.user.id }, going === true, today))) return { ok: false, error: "not_found" };
    return { ok: true, events: await listEventsFor(db, today, session.user.id) };
  } catch (error) {
    console.error("Saving attendance failed", error);
    return { ok: false, error: "failed" };
  }
}
