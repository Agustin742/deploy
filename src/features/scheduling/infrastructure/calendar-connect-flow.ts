import "server-only";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { SIGN_IN_PATH } from "@/features/auth/domain/route-guard";
import { readAuthEnv } from "@/features/auth/infrastructure/auth-env";
import { requireStaffSession } from "@/features/auth/infrastructure/session";
import { getDb } from "@/shared/db/get-db";
import { deleteConnection, findConnection, saveConnection } from "./calendar-connection-repository";
import { usesLocalCalendar } from "./local-calendar";
import { buildConsentUrl, CALENDAR_SCOPES, exchangeCode, GoogleError, revokeToken } from "./google-oauth";

/**
 * The OAuth connect flow for recruiters, kept apart from sign-in (Better Auth is untouched).
 * The route files under `src/app/api/calendar/` only forward to these handlers.
 *
 * Every handler checks the staff session first: that call awaits `headers()`, which marks the request
 * dynamic before any env is read (required by cacheComponents; `next build` never needs the env).
 * Who is connecting always comes from the session, never from the request.
 */
const STATE_COOKIE = "dyc_calendar_state";
const STATE_MAX_AGE_SECONDS = 600;
const AGENDA_PATH = "/app/admin/agenda";
const CALLBACK_PATH = "/api/calendar/callback";

const to = (baseURL: string, path: string, status?: number) => NextResponse.redirect(new URL(path, `${baseURL}/`), status);
const agenda = (baseURL: string, outcome: string, status?: number) => to(baseURL, `${AGENDA_PATH}?calendar=${outcome}`, status);

function clearState(response: NextResponse, baseURL: string): NextResponse {
  response.cookies.set(STATE_COOKIE, "", {
    httpOnly: true,
    secure: baseURL.startsWith("https:"),
    sameSite: "lax",
    path: "/api/calendar",
    maxAge: 0,
  });
  return response;
}

function sameState(expected: string | undefined, actual: string | null): boolean {
  if (!expected || !actual) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(actual);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Starts the consent flow: remembers a random state in a cookie and sends the recruiter to Google. */
export async function handleConnect(): Promise<NextResponse> {
  const staff = await requireStaffSession();
  const { baseURL, secret, google } = readAuthEnv();
  if (!staff) return to(baseURL, SIGN_IN_PATH);
  if (usesLocalCalendar()) {
    const { id, email } = staff.session.user;
    await saveConnection(getDb(), { userId: id, googleEmail: email, refreshToken: "local", scopes: CALENDAR_SCOPES.join(" ") }, secret);
    return agenda(baseURL, "connected");
  }
  if (!google) return agenda(baseURL, "not_configured");

  const state = randomBytes(32).toString("base64url");
  const response = NextResponse.redirect(
    buildConsentUrl({
      clientId: google.clientId,
      redirectUri: `${baseURL}${CALLBACK_PATH}`,
      state,
      loginHint: staff.session.user.email,
    }),
  );
  response.cookies.set(STATE_COOKIE, state, {
    httpOnly: true,
    secure: baseURL.startsWith("https:"),
    sameSite: "lax",
    path: "/api/calendar",
    maxAge: STATE_MAX_AGE_SECONDS,
  });
  return response;
}

/** Finishes the flow: checks the state, exchanges the code and stores the encrypted connection. */
export async function handleCallback(request: NextRequest): Promise<NextResponse> {
  const staff = await requireStaffSession();
  const { baseURL, secret, google } = readAuthEnv();
  if (!staff) return to(baseURL, SIGN_IN_PATH);
  const done = (outcome: string) => clearState(agenda(baseURL, outcome), baseURL);

  const params = request.nextUrl.searchParams;
  if (!sameState(request.cookies.get(STATE_COOKIE)?.value, params.get("state"))) return done("error");
  const code = params.get("code");
  if (params.has("error") || !code || !google) return done("error");

  let tokens: Awaited<ReturnType<typeof exchangeCode>>;
  try {
    tokens = await exchangeCode({ ...google, redirectUri: `${baseURL}${CALLBACK_PATH}`, code });
  } catch (error) {
    if (!(error instanceof GoogleError)) throw error;
    return done("error");
  }

  // Booking needs offline access and both calendar scopes: Google lets people untick scopes on the consent screen.
  const granted = new Set(tokens.scope.split(" "));
  if (!tokens.refreshToken || !CALENDAR_SCOPES.every((scope) => granted.has(scope))) {
    await revokeToken(tokens.refreshToken ?? tokens.accessToken).catch(() => undefined);
    return done("missing_scope");
  }

  await saveConnection(
    getDb(),
    { userId: staff.session.user.id, googleEmail: tokens.email, refreshToken: tokens.refreshToken, scopes: tokens.scope },
    secret,
  );
  return done("connected");
}

/** Revokes the token at Google (best effort) and deletes the session user's connection. */
export async function handleDisconnect(request: NextRequest): Promise<NextResponse> {
  const staff = await requireStaffSession();
  const { baseURL, secret } = readAuthEnv();
  // CSRF: a form post from another site carries its own Origin, or none.
  if (!staff || request.headers.get("origin") !== new URL(baseURL).origin) {
    return new NextResponse(null, { status: 403 });
  }

  const db = getDb();
  const userId = staff.session.user.id;
  try {
    const connection = await findConnection(db, userId, secret);
    if (connection && !usesLocalCalendar()) await revokeToken(connection.refreshToken);
  } catch {
    // Unreadable token or Google unreachable: the connection is deleted below either way.
  }
  await deleteConnection(db, userId);
  // 303 turns the POST into a GET of the agenda.
  return agenda(baseURL, "disconnected", 303);
}
