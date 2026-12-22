import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDb, type DbHandle } from "@/shared/db/client";
import * as schema from "@/shared/db/schema";
import { testDatabaseUrl, truncateAllTables } from "@/shared/db/testing/test-db";
import { verifyUnsubscribe } from "./digest-auth";
import { runReminderDigest, unsubscribeMember, type DigestMessage } from "./digest-service";

const secret = "s".repeat(32);
// 13:00 UTC = 10:00 in Buenos Aires on 2026-12-11.
const DAY1 = new Date("2026-12-11T13:00:00Z");
const DAY2 = new Date("2026-12-12T13:00:00Z");

describe("runReminderDigest", () => {
  let handle: DbHandle;
  const db = () => handle.db;
  let sent: DigestMessage[];
  let failFor: string | null;

  const run = (now: Date) =>
    runReminderDigest({
      db: db(),
      now: () => now,
      baseUrl: "https://somosdeploy.com",
      secret,
      send: async (m) => {
        if (m.to === failFor) throw new Error("smtp down");
        sent.push(m);
      },
    });

  const app = (userId: string, id: string, estado: string, estadoDesde: string) =>
    db().insert(schema.applications).values({ userId, id, empresa: `Empresa ${id}`, puesto: "Frontend", estado, estadoDesde, fecha: estadoDesde });

  beforeAll(() => {
    handle = createDb(testDatabaseUrl());
  });
  afterAll(async () => {
    await handle.close();
  });
  beforeEach(async () => {
    sent = [];
    failFor = null;
    await truncateAllTables(db());
    await db()
      .insert(schema.user)
      .values(
        ["ana", "beto", "carla"].map((id) => ({
          id,
          name: `${id[0]!.toUpperCase()}${id.slice(1)} Test`,
          email: `${id}@example.com`,
          emailVerified: true,
          createdAt: new Date("2026-11-01T10:00:00Z"),
          updatedAt: new Date("2026-11-01T10:00:00Z"),
        })),
      );
    await db()
      .insert(schema.allowedEmails)
      .values([{ email: "ana@example.com" }, { email: "beto@example.com" }, { email: "carla@example.com", role: "admin" }]);
  });

  it("emails members with pending questions only, with signed unsubscribe links", async () => {
    await app("ana", "a1", "Postulado", "2026-12-01"); // 10 days: "reply"
    await app("beto", "b1", "Postulado", "2026-12-09"); // 2 days: nothing yet
    await app("carla", "c1", "Postulado", "2026-12-01"); // staff: never emailed

    expect(await run(DAY1)).toEqual({ sent: 1, skipped: 1, failed: 0 });
    expect(sent).toHaveLength(1);
    expect(sent[0]!.to).toBe("ana@example.com");
    expect(sent[0]!.text).toContain("¿Te respondieron de Empresa a1?");
    expect(sent[0]!.text).toContain("https://somosdeploy.com/app");
    const link = new URL(sent[0]!.unsubscribeUrl);
    expect(link.pathname).toBe("/api/reminders/unsubscribe");
    expect(verifyUnsubscribe(link.searchParams.get("u")!, link.searchParams.get("t")!, secret)).toBe(true);
    const [row] = await db().select().from(schema.reminderEmails).where(eq(schema.reminderEmails.userId, "ana"));
    expect(row).toMatchObject({ lastSentOn: "2026-12-11", lastKeys: '["reply:a1:"]', unsubscribedAt: null });
  });

  it("tells a member about a new task once, about a stall once, and not when it moves again", async () => {
    const task = (updatedAt: Date) =>
      db().insert(schema.memberTasks).values({ memberId: "ana", authorEmail: "carla@example.com", title: "Hablar con 5 personas", steps: "[]", createdAt: updatedAt, updatedAt });
    await task(new Date("2026-12-10T12:00:00Z"));
    expect(await run(DAY1)).toEqual({ sent: 1, skipped: 1, failed: 0 });
    expect(sent[0]!.to).toBe("ana@example.com");
    expect(sent[0]!.subject).toBe("Tenés 1 tarea pendiente en Deploy your Career");
    expect(sent[0]!.text).toContain("- Hablar con 5 personas");
    expect((await run(DAY2)).sent).toBe(0);

    // Five days without changes: one email saying it stalled, then nothing more.
    const stalled = new Date("2026-12-17T13:00:00Z");
    expect((await run(stalled)).sent).toBe(1);
    expect(sent.at(-1)!.text).toContain("Hablar con 5 personas (hace 7 días que no avanza)");
    expect((await run(new Date("2026-12-18T13:00:00Z"))).sent).toBe(0);

    // The member ticks a step: moving again is not news.
    await db().update(schema.memberTasks).set({ updatedAt: new Date("2026-12-18T15:00:00Z") });
    expect((await run(new Date("2026-12-19T13:00:00Z"))).sent).toBe(0);

    // Done tasks are not told.
    await db().update(schema.memberTasks).set({ doneAt: new Date("2026-12-19T15:00:00Z") });
    await task(new Date("2026-12-01T12:00:00Z"));
    await db().update(schema.memberTasks).set({ doneAt: new Date("2026-12-19T15:00:00Z") });
    expect((await run(new Date("2026-12-20T13:00:00Z"))).sent).toBe(0);
  });

  it("tells a member once that someone gave them a hand, and not after they read it", async () => {
    const [ana, beto] = [{ userId: "ana", name: "Ana", published: true }, { userId: "beto", name: "Beto", published: true }];
    await db().insert(schema.memberProfiles).values([ana, beto]);
    const help = { userId: "ana", kind: "ayuda", text: "¿Me ayudan?", endsAt: new Date("2026-12-20T00:00:00Z") };
    const [{ insertId }] = await db().insert(schema.boardNotes).values(help);
    await db().insert(schema.boardAnswers).values({ noteId: insertId, userId: "beto", text: "Palabras privadas" });
    expect(await run(DAY1)).toEqual({ sent: 1, skipped: 1, failed: 0 });
    expect(sent[0]).toMatchObject({ to: "ana@example.com", subject: "Beto te da una mano en el corcho" });
    expect(sent[0]!.text).not.toContain("Palabras privadas");
    expect((await run(DAY2)).sent).toBe(0);
    await db().delete(schema.reminderEmails);
    await db().update(schema.boardAnswers).set({ seenAt: DAY1 });
    expect((await run(DAY2)).sent).toBe(0);
  });

  it("does not email a member whose access ended", async () => {
    await app("ana", "a1", "Postulado", "2026-12-01");
    await db().update(schema.allowedEmails).set({ accessUntil: DAY1 }).where(eq(schema.allowedEmails.email, "ana@example.com"));
    expect(await run(DAY1)).toEqual({ sent: 0, skipped: 1, failed: 0 });
  });

  it("sends once a day and only again when a new question appears", async () => {
    await app("ana", "a1", "Postulado", "2026-12-01");
    await run(DAY1);
    expect((await run(DAY1)).sent).toBe(0);
    expect((await run(DAY2)).sent).toBe(0);

    await app("ana", "a2", "Por postular", "2026-12-08"); // 4 days on DAY2: "apply"
    expect(await run(DAY2)).toEqual({ sent: 1, skipped: 1, failed: 0 });
    expect(sent.at(-1)!.subject).toBe("Tenés 2 preguntas pendientes en Deploy your Career");
  });

  it("goes on with the others when one email fails, and retries it on the next run", async () => {
    await app("ana", "a1", "Postulado", "2026-12-01");
    await app("beto", "b1", "Postulado", "2026-12-01");
    failFor = "ana@example.com";
    expect(await run(DAY1)).toEqual({ sent: 1, skipped: 0, failed: 1 });
    expect(await db().select().from(schema.reminderEmails).where(eq(schema.reminderEmails.userId, "ana"))).toEqual([]);

    failFor = null;
    expect(await run(DAY1)).toEqual({ sent: 1, skipped: 1, failed: 0 });
  });

  it("stops emailing a member who unsubscribed, keeping the first unsubscribe time", async () => {
    await app("ana", "a1", "Postulado", "2026-12-01");
    await unsubscribeMember(db(), "ana", DAY1);
    await unsubscribeMember(db(), "ana", DAY2);
    await unsubscribeMember(db(), "nobody", DAY1);

    expect(await run(DAY1)).toEqual({ sent: 0, skipped: 2, failed: 0 });
    const rows = await db().select().from(schema.reminderEmails);
    expect(rows).toEqual([{ userId: "ana", lastSentOn: "", lastKeys: "", unsubscribedAt: DAY1 }]);
  });
});
