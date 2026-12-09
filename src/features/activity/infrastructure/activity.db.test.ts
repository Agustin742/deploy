import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { newApp } from "@/features/applications/domain/applications";
import { applyCommandBatch } from "@/features/sync/infrastructure/apply-commands";
import { createDb, type DbHandle } from "@/shared/db/client";
import * as schema from "@/shared/db/schema";
import { testDatabaseUrl, truncateAllTables } from "@/shared/db/testing/test-db";

const session = vi.hoisted(() => ({ current: null as null | { user: { id: string } } }));
const database = vi.hoisted(() => ({ current: null as unknown }));
vi.mock("@/features/auth/infrastructure/session", () => ({ requireAllowedSession: async () => session.current }));
vi.mock("@/shared/db/get-db", () => ({ getDb: () => database.current }));

import { recordCvUpload, recordReminderAnswer } from "./actions";

const TODAY = "2026-12-07";
const now = new Date();

describe("activity events", () => {
  let handle: DbHandle;
  const db = () => handle.db;
  const events = async () =>
    (await db().select().from(schema.activityEvents)).map(({ userId, type }) => ({ userId, type }));

  beforeAll(() => {
    handle = createDb(testDatabaseUrl());
    database.current = handle.db;
  });
  afterAll(() => handle.close());
  beforeEach(async () => {
    session.current = null;
    await truncateAllTables(db());
    await db()
      .insert(schema.user)
      .values(["u1", "u2"].map((id) => ({ id, name: id, email: `${id}@example.com`, emailVerified: true, createdAt: now, updatedAt: now })));
  });

  describe("report_saved", () => {
    it("is recorded once, when an application's report goes from empty to non-empty", async () => {
      expect(await applyCommandBatch(db(), "u1", [{ type: "app.create", app: newApp({ id: "a1" }, TODAY) }])).toEqual({ ok: true });
      expect(await events()).toEqual([]);

      await applyCommandBatch(db(), "u1", [{ type: "app.setFields", id: "a1", fields: { report: "# Informe" } }]);
      await applyCommandBatch(db(), "u1", [{ type: "app.setFields", id: "a1", fields: { report: "# Informe editado" } }]);
      await applyCommandBatch(db(), "u1", [{ type: "app.setFields", id: "a1", fields: { empresa: "Acme" } }]);
      expect(await events()).toEqual([{ userId: "u1", type: "report_saved" }]);
    });

    it("is recorded again after the report was cleared and filled", async () => {
      await applyCommandBatch(db(), "u1", [{ type: "app.create", app: newApp({ id: "a1" }, TODAY) }]);
      await applyCommandBatch(db(), "u1", [{ type: "app.setFields", id: "a1", fields: { report: "uno" } }]);
      await applyCommandBatch(db(), "u1", [{ type: "app.setFields", id: "a1", fields: { report: "" } }]);
      await applyCommandBatch(db(), "u1", [{ type: "app.setFields", id: "a1", fields: { report: "dos" } }]);
      expect(await events()).toHaveLength(2);
    });

    it("ignores whitespace-only reports", async () => {
      await applyCommandBatch(db(), "u1", [{ type: "app.create", app: newApp({ id: "a1" }, TODAY) }]);
      await applyCommandBatch(db(), "u1", [{ type: "app.setFields", id: "a1", fields: { report: "  \n" } }]);
      expect(await events()).toEqual([]);
    });

    it("is recorded when an application is created with a report", async () => {
      await applyCommandBatch(db(), "u1", [{ type: "app.create", app: { ...newApp({ id: "a1" }, TODAY), report: "# Informe" } }]);
      expect(await events()).toEqual([{ userId: "u1", type: "report_saved" }]);
    });

    it("is rolled back with a failed batch", async () => {
      await applyCommandBatch(db(), "u1", [{ type: "app.create", app: newApp({ id: "a1" }, TODAY) }]);
      const result = await applyCommandBatch(db(), "u1", [
        { type: "app.setFields", id: "a1", fields: { report: "# Informe" } },
        { type: "app.remove", id: "nope" },
      ]);
      expect(result).toEqual({ ok: false, error: "not_found", index: 1 });
      expect(await events()).toEqual([]);
    });
  });

  describe("recordCvUpload", () => {
    it("records a cv_upload for the signed-in user", async () => {
      session.current = { user: { id: "u2" } };
      expect(await recordCvUpload()).toEqual({ ok: true });
      expect(await events()).toEqual([{ userId: "u2", type: "cv_upload" }]);
    });

    it("rejects a request without an allowed session and records nothing", async () => {
      expect(await recordCvUpload()).toEqual({ ok: false, error: "unauthorized" });
      expect(await events()).toEqual([]);
    });
  });

  describe("recordReminderAnswer", () => {
    it("records a reminder_answered for the signed-in user", async () => {
      session.current = { user: { id: "u1" } };
      expect(await recordReminderAnswer()).toEqual({ ok: true });
      expect(await events()).toEqual([{ userId: "u1", type: "reminder_answered" }]);
    });

    it("rejects a request without an allowed session and records nothing", async () => {
      expect(await recordReminderAnswer()).toEqual({ ok: false, error: "unauthorized" });
      expect(await events()).toEqual([]);
    });
  });
});
