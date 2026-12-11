import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => ({ run: 0, unsubscribed: [] as string[] }));
vi.mock("@/shared/db/get-db", () => ({ getDb: () => ({}) }));
vi.mock("./digest-sender", () => ({ createDigestSender: () => async () => {} }));
vi.mock("./digest-service", () => ({
  runReminderDigest: async () => {
    calls.run += 1;
    return { sent: 0, skipped: 0, failed: 0 };
  },
  unsubscribeMember: async (_db: unknown, userId: string) => {
    calls.unsubscribed.push(userId);
  },
}));

import { POST as cron } from "@/app/api/cron/reminders-digest/route";
import { GET as askUnsubscribe, POST as unsubscribe } from "@/app/api/reminders/unsubscribe/route";
import { signUnsubscribe } from "./digest-auth";

const authSecret = "a".repeat(32);
const cronSecret = "c".repeat(32);
const env = { ...process.env };

beforeEach(() => {
  calls.run = 0;
  calls.unsubscribed = [];
  process.env.BETTER_AUTH_SECRET = authSecret;
  process.env.BETTER_AUTH_URL = "https://somosdeploy.com";
  process.env.CRON_SECRET = cronSecret;
});
afterEach(() => {
  process.env = { ...env };
});

const cronCall = (authorization?: string) =>
  cron(new Request("https://somosdeploy.com/api/cron/reminders-digest", { method: "POST", headers: authorization ? { authorization } : {} }));

describe("cron route", () => {
  it("runs the digest with the bearer secret", async () => {
    const res = await cronCall(`Bearer ${cronSecret}`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ sent: 0, skipped: 0, failed: 0 });
    expect(calls.run).toBe(1);
  });

  it("refuses a wrong or missing secret, and every call while CRON_SECRET is unset", async () => {
    expect((await cronCall(`Bearer ${authSecret}`)).status).toBe(401);
    expect((await cronCall()).status).toBe(401);
    delete process.env.CRON_SECRET;
    expect((await cronCall("Bearer ")).status).toBe(401);
    expect(calls.run).toBe(0);
  });
});

describe("unsubscribe route", () => {
  const url = (userId: string, token: string) => `https://somosdeploy.com/api/reminders/unsubscribe?u=${userId}&t=${token}`;

  it("only asks on GET, so link scanners unsubscribe nobody", async () => {
    const res = await askUnsubscribe(new Request(url("ana", signUnsubscribe("ana", authSecret))));
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('<form method="post">');
    expect(calls.unsubscribed).toEqual([]);
  });

  it("unsubscribes the signed member on POST", async () => {
    const res = await unsubscribe(new Request(url("ana", signUnsubscribe("ana", authSecret)), { method: "POST" }));
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("no te vamos a mandar más estos emails");
    expect(calls.unsubscribed).toEqual(["ana"]);
  });

  it("refuses a token signed for someone else", async () => {
    const res = await unsubscribe(new Request(url("beto", signUnsubscribe("ana", authSecret)), { method: "POST" }));
    expect(res.status).toBe(400);
    expect(calls.unsubscribed).toEqual([]);
  });
});
