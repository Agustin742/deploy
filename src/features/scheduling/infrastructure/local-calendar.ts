import { eq } from "drizzle-orm";
import type { Database } from "@/shared/db/client";
import type { BookingDeps } from "../application/booking-service";
import { findConnectionStatus } from "./calendar-connection-repository";
import { appointments } from "./schema";

/** Only `pnpm dev:local` and `pnpm dev:payments` turn it on, and never in a published build. */
export const usesLocalCalendar = (env: Partial<NodeJS.ProcessEnv> = process.env): boolean => env.NODE_ENV === "development" && env.LOCAL_CALENDAR === "1";

/** Stands in for Google Calendar on a developer's machine: always free, sends no mail, and its events are the saved sessions. */
export function localCalendar(db: Database): Pick<BookingDeps, "accessToken" | "calendar"> {
  return {
    accessToken: async (userId) => ((await findConnectionStatus(db, userId)) ? "local" : null),
    calendar: {
      queryBusy: async () => [],
      insertEvent: async (_token, event) => ({ id: `local-${event.requestId}`, meetUrl: "https://meet.google.com/" }),
      getEvent: async (_token, id) => {
        const [saved] = await db.select().from(appointments).where(eq(appointments.googleEventId, id)).limit(1);
        return saved ? { start: saved.startAt, end: saved.endAt, status: "confirmed" } : null;
      },
      deleteEvent: async () => {},
    },
  };
}
