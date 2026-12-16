import "server-only";
import { connection } from "next/server";
import { getDb } from "@/shared/db/get-db";
import { eventsToday, type EventView } from "../domain/event";
import { listEvents } from "./events-repository";

/** The events for anyone, read per request. Null when the database fails: the public pages must still show. */
export async function publicEvents(): Promise<EventView[] | null> {
  await connection();
  try {
    return await listEvents(getDb(), eventsToday());
  } catch (error) {
    console.error("Loading public events failed", error);
    return null;
  }
}
