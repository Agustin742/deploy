import "server-only";
import { eq } from "drizzle-orm";
import type { Database } from "@/shared/db/client";
import { calendarConnections } from "./schema";
import { type FetchFn, GoogleError, refreshAccessToken } from "./google-oauth";
import { decryptToken, encryptToken } from "./token-crypto";

export interface ConnectionInput {
  userId: string;
  googleEmail: string;
  /** Plain refresh token; it is encrypted before it reaches the database. */
  refreshToken: string;
  scopes: string;
}

/** What the UI may know about a connection: never the token. */
export interface ConnectionStatus {
  googleEmail: string;
  scopes: string;
  connectedAt: Date;
}

/** Connecting again replaces the previous connection of the same user. */
export async function saveConnection(db: Database, input: ConnectionInput, secret: string): Promise<void> {
  const values = {
    googleEmail: input.googleEmail,
    refreshToken: encryptToken(input.refreshToken, secret),
    scopes: input.scopes,
    connectedAt: new Date(),
  };
  await db
    .insert(calendarConnections)
    .values({ userId: input.userId, ...values })
    .onDuplicateKeyUpdate({ set: values });
}

export async function findConnectionStatus(db: Database, userId: string): Promise<ConnectionStatus | null> {
  const [row] = await db
    .select({
      googleEmail: calendarConnections.googleEmail,
      scopes: calendarConnections.scopes,
      connectedAt: calendarConnections.connectedAt,
    })
    .from(calendarConnections)
    .where(eq(calendarConnections.userId, userId));
  return row ?? null;
}

/** The connection with its refresh token decrypted. Throws when the stored token cannot be decrypted. */
export async function findConnection(
  db: Database,
  userId: string,
  secret: string,
): Promise<(ConnectionStatus & { userId: string; refreshToken: string }) | null> {
  const [row] = await db.select().from(calendarConnections).where(eq(calendarConnections.userId, userId));
  if (!row) return null;
  return {
    userId: row.userId,
    googleEmail: row.googleEmail,
    scopes: row.scopes,
    connectedAt: row.connectedAt,
    refreshToken: decryptToken(row.refreshToken, secret),
  };
}

export async function deleteConnection(db: Database, userId: string): Promise<void> {
  await db.delete(calendarConnections).where(eq(calendarConnections.userId, userId));
}

export interface AccessTokenDeps {
  secret: string;
  google: { clientId: string; clientSecret: string };
  fetchFn?: FetchFn;
  now?: Date;
}

/**
 * A fresh Google access token for the user, or null when they have no usable connection.
 * A revoked or expired grant (`invalid_grant`) or a token that no longer decrypts (the app secret
 * changed) removes the connection, so the recruiter sees "not connected" and reconnects.
 * Transient Google failures are rethrown and leave the connection untouched.
 */
export async function accessTokenFor(db: Database, userId: string, deps: AccessTokenDeps): Promise<string | null> {
  let connection: Awaited<ReturnType<typeof findConnection>>;
  try {
    connection = await findConnection(db, userId, deps.secret);
  } catch {
    await deleteConnection(db, userId);
    return null;
  }
  if (!connection) return null;
  try {
    const { accessToken } = await refreshAccessToken({
      ...deps.google,
      refreshToken: connection.refreshToken,
      fetchFn: deps.fetchFn,
      now: deps.now,
    });
    return accessToken;
  } catch (error) {
    if (error instanceof GoogleError && error.code === "invalid_grant") {
      await deleteConnection(db, userId);
      return null;
    }
    throw error;
  }
}
