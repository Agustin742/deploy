import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { newApp } from "@/features/applications/domain/applications";
import { recordActivity } from "@/features/activity/infrastructure/activity-repository";
import { applyCommandBatch } from "@/features/sync/infrastructure/apply-commands";
import { createDb, type DbHandle } from "@/shared/db/client";
import * as schema from "@/shared/db/schema";
import { testDatabaseUrl, truncateAllTables } from "@/shared/db/testing/test-db";
import { readAdminRows, readMemberData, readOverviewInput } from "./metrics-repository";

const TODAY = "2026-12-07";
const at = (s: string) => new Date(s);
const OWNERS = ["owner@example.com"];
const ALL = { owners: OWNERS };
const CARLA = { owners: OWNERS, mentorEmail: "carla@example.com" };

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
        ["ana", "beto", "owner", "carla"].map((id, i) => ({
          id,
          name: id,
          email: `${id}@example.com`,
          emailVerified: true,
          createdAt: at(`2026-11-0${i + 1}T10:00:00Z`),
          updatedAt: at("2026-11-01T10:00:00Z"),
        })),
      );
    await db()
      .insert(schema.allowedEmails)
      .values([
        { email: "ana@example.com", mentorEmail: "carla@example.com" },
        { email: "beto@example.com" },
        { email: "nuevo@example.com" },
        { email: "pendiente@example.com", mentorEmail: "carla@example.com" },
        { email: "carla@example.com", role: "admin" },
        { email: "sinentrar@example.com", role: "admin" },
      ]);
    await db()
      .insert(schema.session)
      .values([
        { id: "s1", token: "t1", userId: "ana", expiresAt: at("2027-01-01"), createdAt: at("2026-12-01"), updatedAt: at("2026-12-01T10:00:00Z") },
        { id: "s2", token: "t2", userId: "ana", expiresAt: at("2027-01-01"), createdAt: at("2026-12-05"), updatedAt: at("2026-12-05T10:00:00Z") },
        { id: "s3", token: "t3", userId: "carla", expiresAt: at("2027-01-01"), createdAt: at("2026-12-04"), updatedAt: at("2026-12-04T10:00:00Z") },
      ]);
    await applyCommandBatch(db(), "ana", [
      { type: "goal.set", goal: 8, goalSet: true },
      { type: "app.create", app: { ...newApp({ id: "a1", fuente: "LinkedIn", estado: "Postulado", fecha: "2026-12-02" }, TODAY), jd: "descripción privada", report: "informe privado" } },
    ]);
    await applyCommandBatch(db(), "owner", [{ type: "app.create", app: newApp({ id: "o1" }, TODAY) }]);
    await recordActivity(db(), "beto", "cv_upload");
    await recordActivity(db(), "carla", "login");
  });

  it("reads members without owners or admins, the pending invites, application categories and events", async () => {
    const input = await readOverviewInput(db(), ALL);
    expect(input.members.map((m) => m.id)).toEqual(["ana", "beto"]);
    expect(input.members[0]).toMatchObject({
      email: "ana@example.com",
      goal: 8,
      lastSessionAt: at("2026-12-05T10:00:00Z"),
      mentorEmail: "carla@example.com",
    });
    expect(input.members[1]).toMatchObject({ goal: 0, lastSessionAt: null, mentorEmail: null });
    expect(input.invitedPending).toBe(2);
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
    const input = await readOverviewInput(db(), { owners: [] });
    expect(input.members.map((m) => m.id)).toEqual(["ana", "beto", "owner"]);
  });

  it("scopes everything to one admin's members", async () => {
    const input = await readOverviewInput(db(), CARLA);
    expect(input.members.map((m) => m.id)).toEqual(["ana"]);
    expect(input.invitedPending).toBe(1);
    expect(new Set(input.apps.map((a) => a.userId))).toEqual(new Set(["ana"]));
    expect(new Set(input.events.map((e) => e.userId))).toEqual(new Set(["ana"]));

    const none = await readOverviewInput(db(), { owners: OWNERS, mentorEmail: "sinentrar@example.com" });
    expect(none).toEqual({ members: [], invitedPending: 0, apps: [], events: [] });
  });

  it("reads the admins with their account and last session, signed up or not", async () => {
    expect(await readAdminRows(db())).toEqual([
      { email: "carla@example.com", userId: "carla", name: "carla", lastSessionAt: at("2026-12-04T10:00:00Z") },
      { email: "sinentrar@example.com", userId: null, name: null, lastSessionAt: null },
    ]);
  });

  it("reads one member's state and events, and nothing for an owner or an unknown id", async () => {
    const data = await readMemberData(db(), ALL, "ana");
    expect(data?.member).toMatchObject({ id: "ana", email: "ana@example.com", lastSessionAt: at("2026-12-05T10:00:00Z") });
    expect(data?.state.apps.map((a) => a.id)).toEqual(["a1"]);
    expect(data?.events.map((e) => e.type)).toEqual(["report_saved"]);
    expect(await readMemberData(db(), ALL, "owner")).toBeNull();
    expect(await readMemberData(db(), ALL, "nope")).toBeNull();
    expect(await readMemberData(db(), ALL, "carla")).toBeNull();
  });

  it("lets an admin read only their own members", async () => {
    expect((await readMemberData(db(), CARLA, "ana"))?.member.id).toBe("ana");
    expect(await readMemberData(db(), CARLA, "beto")).toBeNull();
    expect(await readMemberData(db(), CARLA, "carla")).toBeNull();
  });
  it("never shows an admin an owner, another admin or a user without access, even when rows point at the admin", async () => {
    await db()
      .insert(schema.user)
      .values(
        ["sinfila", "admin2"].map((id) => ({
          id,
          name: id,
          email: `${id}@example.com`,
          emailVerified: true,
          createdAt: at("2026-11-10T10:00:00Z"),
          updatedAt: at("2026-11-10T10:00:00Z"),
        })),
      );
    await db()
      .insert(schema.allowedEmails)
      .values([
        { email: "owner@example.com", mentorEmail: "carla@example.com" },
        { email: "admin2@example.com", role: "admin", mentorEmail: "carla@example.com" },
      ]);
    for (const id of ["owner", "admin2", "sinfila"]) expect(await readMemberData(db(), CARLA, id)).toBeNull();
    expect((await readOverviewInput(db(), CARLA)).members.map((m) => m.id)).toEqual(["ana"]);
  });
});
