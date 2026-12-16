import { and, asc, count, eq, gte, inArray } from "drizzle-orm";
import type { Database } from "@/shared/db/client";
import { affectedRows } from "@/shared/db/rows";
import type { EventFields, EventView, MyEventView } from "../domain/event";
import { eventAttendance, events } from "./schema";

export const imagePath = (id: number, version: string) => `/api/eventos/${id}/imagen?v=${version}`;

/** Events from `today` on, soonest first, without the image bytes. */
export async function listEvents(db: Database, today: string): Promise<EventView[]> {
  const rows = await db
    .select({
      id: events.id,
      name: events.name,
      date: events.date,
      time: events.time,
      online: events.online,
      place: events.place,
      link: events.link,
      hostGoing: events.hostGoing,
      imageVersion: events.imageVersion,
    })
    .from(events)
    .where(gte(events.date, today))
    .orderBy(asc(events.date), asc(events.time), asc(events.id));
  if (!rows.length) return [];
  const counts = await db
    .select({ eventId: eventAttendance.eventId, n: count() })
    .from(eventAttendance)
    .where(inArray(eventAttendance.eventId, rows.map((r) => r.id)))
    .groupBy(eventAttendance.eventId);
  const byEvent = new Map(counts.map((c) => [c.eventId, c.n]));
  return rows.map(({ imageVersion, ...r }) => ({
    ...r,
    image: imageVersion ? imagePath(r.id, imageVersion) : null,
    going: (byEvent.get(r.id) ?? 0) + (r.hostGoing ? 1 : 0),
  }));
}

/** The same list with the person's own answers. */
export async function listEventsFor(db: Database, today: string, userId: string): Promise<MyEventView[]> {
  const list = await listEvents(db, today);
  const mine = await db.select({ eventId: eventAttendance.eventId }).from(eventAttendance).where(eq(eventAttendance.userId, userId));
  const ids = new Set(mine.map((m) => m.eventId));
  return list.map((e) => ({ ...e, mine: ids.has(e.id) }));
}

/** New base64 to store, `null` to remove the image, `undefined` to leave it as it is. */
export type ImageChange = string | null | undefined;

const imageColumns = (image: ImageChange) =>
  image === undefined ? {} : { image: image ?? "", imageVersion: image ? Date.now().toString(36) : "" };

export async function insertEvent(db: Database, fields: EventFields, image: ImageChange): Promise<void> {
  await db.insert(events).values({ ...fields, ...imageColumns(image) });
}

/** False when the event no longer exists. */
export async function updateEvent(db: Database, id: number, fields: Partial<EventFields>, image?: ImageChange): Promise<boolean> {
  return affectedRows(await db.update(events).set({ ...fields, ...imageColumns(image) }).where(eq(events.id, id))) > 0;
}

export async function deleteEvent(db: Database, id: number): Promise<void> {
  await db.delete(events).where(eq(events.id, id));
}

/** Says the person goes, or no longer goes. Saying it twice changes nothing. False when the event is not listed. */
export async function setAttendance(db: Database, row: { eventId: number; userId: string }, going: boolean, today: string): Promise<boolean> {
  if (!going) {
    await db.delete(eventAttendance).where(and(eq(eventAttendance.eventId, row.eventId), eq(eventAttendance.userId, row.userId)));
    return true;
  }
  const [event] = await db.select({ id: events.id }).from(events).where(and(eq(events.id, row.eventId), gte(events.date, today)));
  if (!event) return false;
  await db.insert(eventAttendance).values(row).onDuplicateKeyUpdate({ set: { userId: row.userId } });
  return true;
}

/** The stored image as base64, or null. */
export async function findImage(db: Database, id: number): Promise<string | null> {
  const [row] = await db.select({ image: events.image }).from(events).where(eq(events.id, id));
  return row?.image || null;
}
