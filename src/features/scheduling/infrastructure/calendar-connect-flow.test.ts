import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Staff = { session: { user: { id: string; email: string } }; role: "owner" | "admin" };
const staff = vi.hoisted(() => ({ current: null as null | Staff }));
const repo = vi.hoisted(() => ({
  saveConnection: vi.fn(async () => undefined),
  findConnection: vi.fn(async (): Promise<unknown> => null),
  deleteConnection: vi.fn(async () => undefined),
}));
const oauth = vi.hoisted(() => ({ exchangeCode: vi.fn(), revokeToken: vi.fn(async () => undefined) }));

vi.mock("@/features/auth/infrastructure/session", () => ({ requireStaffSession: async () => staff.current }));
vi.mock("@/shared/db/get-db", () => ({ getDb: () => ({}) }));
vi.mock("./calendar-connection-repository", () => repo);
vi.mock("./google-oauth", async (importActual) => ({ ...(await importActual<typeof import("./google-oauth")>()), ...oauth }));

import { handleCallback, handleConnect, handleDisconnect } from "./calendar-connect-flow";
import { CALENDAR_SCOPES, GoogleError } from "./google-oauth";

const BASE = "https://somosdeploy.test";
const ENV = {
  BETTER_AUTH_SECRET: "a-secret-that-is-at-least-32-characters-long",
  BETTER_AUTH_URL: BASE,
  GOOGLE_CLIENT_ID: "cid",
  GOOGLE_CLIENT_SECRET: "csecret",
};
const saved: Record<string, string | undefined> = {};
const location = (response: Response) => response.headers.get("location");
const stateCookie = (response: Response) => response.headers.getSetCookie().find((c) => c.startsWith("dyc_calendar_state="));
const callback = (query: string, cookie?: string) =>
  new NextRequest(`${BASE}/api/calendar/callback?${query}`, { headers: cookie ? { cookie: `dyc_calendar_state=${cookie}` } : {} });
const granted = `openid email ${CALENDAR_SCOPES.join(" ")}`;

beforeEach(() => {
  for (const [k, v] of Object.entries(ENV)) {
    saved[k] = process.env[k];
    process.env[k] = v;
  }
  staff.current = { session: { user: { id: "rec", email: "rec@example.com" } }, role: "admin" };
  vi.clearAllMocks();
  oauth.exchangeCode.mockResolvedValue({
    accessToken: "at",
    refreshToken: "rt",
    expiresAt: new Date(),
    scope: granted,
    email: "rec@gmail.com",
  });
});
afterEach(() => {
  for (const [k, v] of Object.entries(saved)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

describe("handleConnect", () => {
  it("sends a non-staff caller to sign in, without a state cookie", async () => {
    staff.current = null;
    const response = await handleConnect();
    expect(location(response)).toBe(`${BASE}/ingresar`);
    expect(stateCookie(response)).toBeUndefined();
  });

  it("reports an unconfigured Google instead of redirecting to it", async () => {
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    const response = await handleConnect();
    expect(location(response)).toBe(`${BASE}/app/admin/agenda?calendar=not_configured`);
  });

  it("sets a short-lived httpOnly state cookie and redirects to Google with the same state", async () => {
    const response = await handleConnect();
    const target = new URL(location(response)!);
    expect(target.origin + target.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(target.searchParams.get("redirect_uri")).toBe(`${BASE}/api/calendar/callback`);
    expect(target.searchParams.get("login_hint")).toBe("rec@example.com");
    const cookie = stateCookie(response)!;
    expect(cookie).toContain(`dyc_calendar_state=${target.searchParams.get("state")}`);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=lax/i);
    expect(cookie).toMatch(/Secure/i);
    expect(cookie).toMatch(/Max-Age=600/i);
    expect(target.searchParams.get("state")!.length).toBeGreaterThanOrEqual(43);
  });
});

describe("handleCallback", () => {
  it("rejects a non-staff caller and exchanges nothing", async () => {
    staff.current = null;
    const response = await handleCallback(callback("code=c&state=s", "s"));
    expect(location(response)).toBe(`${BASE}/ingresar`);
    expect(oauth.exchangeCode).not.toHaveBeenCalled();
  });

  it("rejects a missing cookie, a different state and a missing state, clearing the cookie", async () => {
    for (const request of [callback("code=c&state=s"), callback("code=c&state=other", "s"), callback("code=c", "s")]) {
      const response = await handleCallback(request);
      expect(location(response)).toBe(`${BASE}/app/admin/agenda?calendar=error`);
    }
    expect(oauth.exchangeCode).not.toHaveBeenCalled();
    expect(repo.saveConnection).not.toHaveBeenCalled();
    expect(stateCookie(await handleCallback(callback("code=c&state=other", "s")))).toMatch(/Max-Age=0|Expires=Thu, 01 Jan 1970/i);
  });

  it("treats an error from Google as an error", async () => {
    const response = await handleCallback(callback("error=access_denied&state=s", "s"));
    expect(location(response)).toBe(`${BASE}/app/admin/agenda?calendar=error`);
    expect(oauth.exchangeCode).not.toHaveBeenCalled();
  });

  it("saves the connection for the session user, not for anyone named in the request", async () => {
    const response = await handleCallback(callback("code=c0de&state=s&user=someone-else", "s"));
    expect(location(response)).toBe(`${BASE}/app/admin/agenda?calendar=connected`);
    expect(oauth.exchangeCode).toHaveBeenCalledWith(
      expect.objectContaining({ code: "c0de", redirectUri: `${BASE}/api/calendar/callback`, clientId: "cid", clientSecret: "csecret" }),
    );
    expect(repo.saveConnection).toHaveBeenCalledWith(
      expect.anything(),
      { userId: "rec", googleEmail: "rec@gmail.com", refreshToken: "rt", scopes: granted },
      ENV.BETTER_AUTH_SECRET,
    );
    expect(stateCookie(response)).toMatch(/Max-Age=0|Expires=Thu, 01 Jan 1970/i);
  });

  it("revokes and refuses when Google granted only one calendar scope", async () => {
    oauth.exchangeCode.mockResolvedValue({
      accessToken: "at",
      refreshToken: "rt",
      expiresAt: new Date(),
      scope: `openid email ${CALENDAR_SCOPES[0]}`,
      email: "rec@gmail.com",
    });
    const response = await handleCallback(callback("code=c&state=s", "s"));
    expect(location(response)).toBe(`${BASE}/app/admin/agenda?calendar=missing_scope`);
    expect(oauth.revokeToken).toHaveBeenCalledWith("rt");
    expect(repo.saveConnection).not.toHaveBeenCalled();
  });

  it("revokes the access token and refuses when Google issued no refresh token", async () => {
    oauth.exchangeCode.mockResolvedValue({ accessToken: "at", refreshToken: null, expiresAt: new Date(), scope: granted, email: "x@y.z" });
    const response = await handleCallback(callback("code=c&state=s", "s"));
    expect(location(response)).toBe(`${BASE}/app/admin/agenda?calendar=missing_scope`);
    expect(oauth.revokeToken).toHaveBeenCalledWith("at");
    expect(repo.saveConnection).not.toHaveBeenCalled();
  });

  it("redirects to the error state when the code exchange fails", async () => {
    oauth.exchangeCode.mockRejectedValue(new GoogleError("invalid_grant", "bad code"));
    const response = await handleCallback(callback("code=c&state=s", "s"));
    expect(location(response)).toBe(`${BASE}/app/admin/agenda?calendar=error`);
    expect(repo.saveConnection).not.toHaveBeenCalled();
  });
});

describe("handleDisconnect", () => {
  const post = (origin?: string) =>
    new NextRequest(`${BASE}/api/calendar/disconnect`, { method: "POST", headers: origin ? { origin } : {} });

  it("refuses a caller who is not staff", async () => {
    staff.current = null;
    expect((await handleDisconnect(post(BASE))).status).toBe(403);
    expect(repo.deleteConnection).not.toHaveBeenCalled();
  });

  it("refuses a missing or foreign Origin (CSRF)", async () => {
    expect((await handleDisconnect(post())).status).toBe(403);
    expect((await handleDisconnect(post("https://evil.test"))).status).toBe(403);
    expect(repo.deleteConnection).not.toHaveBeenCalled();
  });

  it("revokes the token and deletes the session user's connection", async () => {
    repo.findConnection.mockResolvedValue({ refreshToken: "rt" });
    const response = await handleDisconnect(post(BASE));
    expect(response.status).toBe(303);
    expect(location(response)).toBe(`${BASE}/app/admin/agenda?calendar=disconnected`);
    expect(oauth.revokeToken).toHaveBeenCalledWith("rt");
    expect(repo.deleteConnection).toHaveBeenCalledWith(expect.anything(), "rec");
  });

  it("still deletes when revoking fails or the stored token cannot be read", async () => {
    repo.findConnection.mockResolvedValue({ refreshToken: "rt" });
    oauth.revokeToken.mockRejectedValueOnce(new GoogleError("network", "down"));
    expect(location(await handleDisconnect(post(BASE)))).toContain("calendar=disconnected");
    repo.findConnection.mockRejectedValueOnce(new Error("cannot decrypt"));
    expect(location(await handleDisconnect(post(BASE)))).toContain("calendar=disconnected");
    expect(repo.deleteConnection).toHaveBeenCalledTimes(2);
  });
});
