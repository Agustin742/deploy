import "server-only";
import { randomUUID } from "node:crypto";
import { readOwnerEmails } from "@/features/access/infrastructure/owner-env";
import { readAuthEnv } from "@/features/auth/infrastructure/auth-env";
import { PLANS } from "@/features/payments/domain/plans";
import { getDb } from "@/shared/db/get-db";
import { accessTokenFor } from "../infrastructure/calendar-connection-repository";
import { deleteEvent, getEvent, insertEvent, queryBusy } from "../infrastructure/google-calendar";
import { localCalendar, usesLocalCalendar } from "../infrastructure/local-calendar";
import type { BookingDeps } from "./booking-service";

/** The real database, Google client and environment. Reads the env per call, never at import time. */
export function liveDeps(): BookingDeps {
  const { secret, google } = readAuthEnv();
  const db = getDb();
  return {
    db,
    now: () => new Date(),
    ownerEmails: readOwnerEmails(),
    accessToken: async (userId) => (google ? accessTokenFor(db, userId, { secret, google }) : null),
    calendar: { queryBusy, insertEvent, getEvent, deleteEvent },
    newId: randomUUID,
    sessionPrice: process.env.MERCADO_PAGO_ACCESS_TOKEN?.trim() ? PLANS.session.amount : null,
    ...(usesLocalCalendar() ? localCalendar(db) : {}),
  };
}
