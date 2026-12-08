import { describe, expect, it, vi } from "vitest";
import {
  buildConsentUrl,
  CALENDAR_SCOPES,
  exchangeCode,
  GoogleError,
  refreshAccessToken,
  revokeToken,
} from "./google-oauth";

const credentials = { clientId: "cid", clientSecret: "csecret" };
const jwt = (payload: object) => `h.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.s`;
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("buildConsentUrl", () => {
  it("asks for offline access, consent, both calendar scopes and the email", () => {
    const url = new URL(
      buildConsentUrl({ clientId: "cid", redirectUri: "https://x.test/api/calendar/callback", state: "st", loginHint: "a@b.com" }),
    );
    expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    const p = url.searchParams;
    expect(p.get("client_id")).toBe("cid");
    expect(p.get("redirect_uri")).toBe("https://x.test/api/calendar/callback");
    expect(p.get("response_type")).toBe("code");
    expect(p.get("access_type")).toBe("offline");
    expect(p.get("prompt")).toBe("consent");
    expect(p.get("include_granted_scopes")).toBe("true");
    expect(p.get("state")).toBe("st");
    expect(p.get("login_hint")).toBe("a@b.com");
    const scopes = p.get("scope")!.split(" ");
    expect(scopes).toEqual(expect.arrayContaining([...CALENDAR_SCOPES, "openid", "email"]));
  });

  it("omits login_hint when none is given", () => {
    const url = new URL(buildConsentUrl({ clientId: "cid", redirectUri: "https://x.test/cb", state: "st" }));
    expect(url.searchParams.has("login_hint")).toBe(false);
  });
});

describe("exchangeCode", () => {
  it("parses tokens, scope and the email from the id_token", async () => {
    const fetchFn = vi.fn(async () =>
      json({
        access_token: "at",
        refresh_token: "rt",
        expires_in: 3600,
        scope: "openid email https://www.googleapis.com/auth/calendar.freebusy",
        id_token: jwt({ email: "rec@example.com" }),
      }),
    );
    const now = new Date("2026-12-01T10:00:00Z");
    const result = await exchangeCode({ ...credentials, redirectUri: "https://x.test/cb", code: "c0de", fetchFn, now });
    expect(result).toEqual({
      accessToken: "at",
      refreshToken: "rt",
      expiresAt: new Date("2026-12-01T11:00:00Z"),
      scope: "openid email https://www.googleapis.com/auth/calendar.freebusy",
      email: "rec@example.com",
    });
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://oauth2.googleapis.com/token");
    const body = new URLSearchParams(init.body as string);
    expect(body.get("grant_type")).toBe("authorization_code");
    expect(body.get("code")).toBe("c0de");
    expect(body.get("client_secret")).toBe("csecret");
    expect(body.get("redirect_uri")).toBe("https://x.test/cb");
  });

  it("returns a null refresh token when Google sends none", async () => {
    const fetchFn = vi.fn(async () =>
      json({ access_token: "at", expires_in: 10, scope: "openid", id_token: jwt({ email: "a@b.com" }) }),
    );
    const result = await exchangeCode({ ...credentials, redirectUri: "r", code: "c", fetchFn });
    expect(result.refreshToken).toBeNull();
  });

  it("maps invalid_grant to a distinguishable error", async () => {
    const fetchFn = vi.fn(async () => json({ error: "invalid_grant", error_description: "Bad Request" }, 400));
    const error = await exchangeCode({ ...credentials, redirectUri: "r", code: "c", fetchFn }).catch((e) => e);
    expect(error).toBeInstanceOf(GoogleError);
    expect(error.code).toBe("invalid_grant");
  });
});

describe("refreshAccessToken", () => {
  it("returns a new access token and its expiry", async () => {
    const fetchFn = vi.fn(async () => json({ access_token: "new", expires_in: 1800 }));
    const now = new Date("2026-12-01T10:00:00Z");
    const result = await refreshAccessToken({ ...credentials, refreshToken: "rt", fetchFn, now });
    expect(result).toEqual({ accessToken: "new", expiresAt: new Date("2026-12-01T10:30:00Z") });
    const body = new URLSearchParams((fetchFn.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body.get("grant_type")).toBe("refresh_token");
    expect(body.get("refresh_token")).toBe("rt");
  });

  it("maps invalid_grant (revoked or expired connection)", async () => {
    const fetchFn = vi.fn(async () => json({ error: "invalid_grant" }, 400));
    await expect(refreshAccessToken({ ...credentials, refreshToken: "rt", fetchFn })).rejects.toMatchObject({
      name: "GoogleError",
      code: "invalid_grant",
    });
  });

  it("maps other failures, including network errors, to other codes", async () => {
    const server = vi.fn(async () => json({ error: "server_error" }, 500));
    await expect(refreshAccessToken({ ...credentials, refreshToken: "rt", fetchFn: server })).rejects.toMatchObject({
      code: "http_error",
    });
    const down = vi.fn(async () => {
      throw new Error("ECONNRESET");
    });
    await expect(refreshAccessToken({ ...credentials, refreshToken: "rt", fetchFn: down })).rejects.toMatchObject({
      code: "network",
    });
  });
});

describe("revokeToken", () => {
  it("posts the token to the revoke endpoint", async () => {
    const fetchFn = vi.fn(async () => new Response("", { status: 200 }));
    await revokeToken("rt", fetchFn);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://oauth2.googleapis.com/revoke");
    expect(new URLSearchParams(init.body as string).get("token")).toBe("rt");
  });

  it("throws a GoogleError when Google refuses", async () => {
    const fetchFn = vi.fn(async () => json({ error: "invalid_token" }, 400));
    await expect(revokeToken("rt", fetchFn)).rejects.toBeInstanceOf(GoogleError);
  });
});
