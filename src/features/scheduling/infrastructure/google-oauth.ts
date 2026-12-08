import "server-only";

export type FetchFn = typeof fetch;

/** Both scopes the booking flow needs: read busy times, and manage only the events we create or own. */
export const CALENDAR_SCOPES = [
  "https://www.googleapis.com/auth/calendar.freebusy",
  "https://www.googleapis.com/auth/calendar.events.owned",
] as const;

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const TIMEOUT_MS = 10_000;

export type GoogleErrorCode =
  /** The refresh token or code is no longer valid: the connection was revoked or expired. */
  | "invalid_grant"
  /** The access token was rejected. */
  | "unauthorized"
  | "http_error"
  | "network"
  | "invalid_response";

export class GoogleError extends Error {
  override name = "GoogleError";
  constructor(
    readonly code: GoogleErrorCode,
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

/** fetch with a timeout; network failures become a typed error instead of leaking internals. */
export async function googleFetch(fetchFn: FetchFn, url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetchFn(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new GoogleError("network", "Could not reach Google");
  }
}

async function errorBody(response: Response): Promise<{ error?: string; description?: string }> {
  try {
    const body = (await response.json()) as { error?: unknown; error_description?: unknown };
    return {
      error: typeof body.error === "string" ? body.error : undefined,
      description: typeof body.error_description === "string" ? body.error_description : undefined,
    };
  } catch {
    return {};
  }
}

async function tokenRequest(fetchFn: FetchFn, params: Record<string, string>): Promise<Record<string, unknown>> {
  const response = await googleFetch(fetchFn, TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params).toString(),
  });
  if (!response.ok) {
    const { error, description } = await errorBody(response);
    if (error === "invalid_grant") throw new GoogleError("invalid_grant", description ?? "Grant is no longer valid", response.status);
    throw new GoogleError("http_error", `Google token endpoint answered ${response.status}${error ? ` (${error})` : ""}`, response.status);
  }
  try {
    return (await response.json()) as Record<string, unknown>;
  } catch {
    throw new GoogleError("invalid_response", "Google token endpoint returned invalid JSON");
  }
}

export interface ConsentUrlInput {
  clientId: string;
  redirectUri: string;
  state: string;
  loginHint?: string;
}

export function buildConsentUrl({ clientId, redirectUri, state, loginHint }: ConsentUrlInput): string {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    // openid + email let us learn which Google account was connected.
    scope: ["openid", "email", ...CALENDAR_SCOPES].join(" "),
    access_type: "offline",
    // Without a fresh consent Google may not return a refresh token on a repeat connection.
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  if (loginHint) params.set("login_hint", loginHint);
  return `${AUTH_URL}?${params.toString()}`;
}

interface Credentials {
  clientId: string;
  clientSecret: string;
}

function expiryFrom(expiresIn: unknown, now: Date): Date {
  const seconds = typeof expiresIn === "number" && expiresIn > 0 ? expiresIn : 3600;
  return new Date(now.getTime() + seconds * 1000);
}

/**
 * Reads the email claim from an id_token without verifying its signature. That is safe here only
 * because the token came straight from Google's token endpoint over TLS in answer to our own request.
 */
function emailFromIdToken(idToken: unknown): string {
  if (typeof idToken !== "string") throw new GoogleError("invalid_response", "Google did not return an id_token");
  try {
    const payload = JSON.parse(Buffer.from(idToken.split(".")[1] ?? "", "base64url").toString("utf8")) as { email?: unknown };
    if (typeof payload.email === "string" && payload.email) return payload.email;
  } catch {
    // handled below
  }
  throw new GoogleError("invalid_response", "Google id_token has no email");
}

export interface ExchangeCodeInput extends Credentials {
  redirectUri: string;
  code: string;
  fetchFn?: FetchFn;
  now?: Date;
}

export interface ExchangedTokens {
  accessToken: string;
  /** Null when Google did not issue one (the caller treats that as a failed connection). */
  refreshToken: string | null;
  expiresAt: Date;
  scope: string;
  email: string;
}

export async function exchangeCode(input: ExchangeCodeInput): Promise<ExchangedTokens> {
  const body = await tokenRequest(input.fetchFn ?? fetch, {
    grant_type: "authorization_code",
    code: input.code,
    client_id: input.clientId,
    client_secret: input.clientSecret,
    redirect_uri: input.redirectUri,
  });
  if (typeof body.access_token !== "string") throw new GoogleError("invalid_response", "Google returned no access token");
  return {
    accessToken: body.access_token,
    refreshToken: typeof body.refresh_token === "string" && body.refresh_token ? body.refresh_token : null,
    expiresAt: expiryFrom(body.expires_in, input.now ?? new Date()),
    scope: typeof body.scope === "string" ? body.scope : "",
    email: emailFromIdToken(body.id_token),
  };
}

export interface RefreshInput extends Credentials {
  refreshToken: string;
  fetchFn?: FetchFn;
  now?: Date;
}

export async function refreshAccessToken(input: RefreshInput): Promise<{ accessToken: string; expiresAt: Date }> {
  const body = await tokenRequest(input.fetchFn ?? fetch, {
    grant_type: "refresh_token",
    refresh_token: input.refreshToken,
    client_id: input.clientId,
    client_secret: input.clientSecret,
  });
  if (typeof body.access_token !== "string") throw new GoogleError("invalid_response", "Google returned no access token");
  return { accessToken: body.access_token, expiresAt: expiryFrom(body.expires_in, input.now ?? new Date()) };
}

/** Revokes a refresh or access token. Callers that disconnect ignore the failure: the row is deleted anyway. */
export async function revokeToken(token: string, fetchFn: FetchFn = fetch): Promise<void> {
  const response = await googleFetch(fetchFn, REVOKE_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ token }).toString(),
  });
  if (!response.ok) throw new GoogleError("http_error", `Google revoke answered ${response.status}`, response.status);
}
