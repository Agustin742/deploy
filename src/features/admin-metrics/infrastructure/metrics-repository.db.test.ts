import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { newApp } from "@/features/applications/domain/applications";
import { recordActivity } from "@/features/activity/infrastructure/activity-repository";
import { applyCommandBatch } from "@/features/sync/infrastructure/apply-commands";
import { createDb, type DbHandle } from "@/shared/db/client";
import * as schema from "@/shared/db/schema";
import { testDatabaseUrl, truncateAllTables } from "@/shared/db/testing/test-db";
import { readMemberData, readOverviewInput } from "./metrics-repository";

const TODAY = "2026-12-07";
const at = (s: string) => new Date(s);
const OWNERS = ["owner@example.com"];

describe("metrics repository", () => {
  let handle: DbHandle;
  const db = () => handle.db;

  beforeAll(() => {
    handle = createDb(testDatabaseUrl());
  });
  afterAll(() => handle.close());
  beforeEach(async () => {
    await truncateAllTables(db());
    await db()
      .insert(schema.user)
      .values(
        ["ana", "beto", "owner"].map((id, i) => ({
          id,
          name: id,
          email: `${id}@example.com`,
          emailVerified: true,
          createdAt: at(`2026-11-0${i + 1}T10:00:00Z`),
          updatedAt: at("2026-11-01T10:00:00Z"),
        })),
      );
    await db().insert(schema.allowedEmails).values([{ email: "ana@example.com" }, { email: "beto@example.com" }, { email: "nuevo@example.com" }]);
    await db()
      .insert(schema.session)
      .values([
        { id: "s1", token: "t1", userId: "ana", expiresAt: at("2027-01-01"), createdAt: at("2026-12-01"), updatedAt: at("2026-12-01T10:00:00Z") },
        { id: "s2", token: "t2", userId: "ana", expiresAt: at("2027-01-01"), createdAt: at("2026-12-05"), updatedAt: at("2026-12-05T10:00:00Z") },
      ]);
    await applyCommandBatch(db(), "ana", [
      { type: "goal.set", goal: 8, goalSet: true },
      { type: "app.create", app: { ...newApp({ id: "a1", fuente: "LinkedIn", estado: "Postulado", fecha: "2026-12-02" }, TODAY), jd: "descripción privada", report: "informe privado" } },
    ]);
    await applyCommandBatch(db(), "owner", [{ type: "app.create", app: newApp({ id: "o1" }, TODAY) }]);
    await recordActivity(db(), "beto", "cv_upload");
  });

  it("reads members without owners, the pending invites, application categories and events", async () => {
    const input = await readOverviewInput(db(), OWNERS);
    expect(input.members.map((m) => m.id)).toEqual(["ana", "beto"]);
    expect(input.members[0]).toMatchObject({ email: "ana@example.com", goal: 8, lastSessionAt: at("2026-12-05T10:00:00Z") });
    expect(input.members[1]).toMatchObject({ goal: 0, lastSessionAt: null });
    expect(input.invitedPending).toBe(1);
    expect(input.apps).toContainEqual({ userId: "ana", fecha: "2026-12-02", fuente: "LinkedIn", estado: "Postulado" });
    // Owner rows come back too; the overview drops every row that is not a member's.
    expect(input.events.map(({ userId, type }) => ({ userId, type }))).toEqual(
      expect.arrayContaining([
        { userId: "ana", type: "report_saved" },
        { userId: "beto", type: "cv_upload" },
      ]),
    );
    expect(JSON.stringify(input)).not.toContain("privad");
  });

  it("works without any owner configured", async () => {
    const input = await readOverviewInput(db(), []);
    expect(input.members.map((m) => m.id)).toEqual(["ana", "beto", "owner"]);
  });

  it("reads one member's state and events, and nothing for an owner or an unknown id", async () => {
    const data = await readMemberData(db(), OWNERS, "ana");
    expect(data?.member).toMatchObject({ id: "ana", email: "ana@example.com", lastSessionAt: at("2026-12-05T10:00:00Z") });
    expect(data?.state.apps.map((a) => a.id)).toEqual(["a1"]);
    expect(data?.events.map((e) => e.type)).toEqual(["report_saved"]);
    expect(await readMemberData(db(), OWNERS, "owner")).toBeNull();
    expect(await readMemberData(db(), OWNERS, "nope")).toBeNull();
  });
});
