import { readMigrationFiles } from "drizzle-orm/migrator";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { getMigrationStatus, migrateOnStart } from "./migrate-on-start";
import { MIGRATIONS } from "./migrations.generated";

const silent = () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn() });

describe("embedded migrations", () => {
  it("match drizzle/ (run `pnpm db:generate` after changing the schema)", () => {
    expect(MIGRATIONS).toEqual(readMigrationFiles({ migrationsFolder: path.join(process.cwd(), "drizzle") }));
  });
});

describe("migrateOnStart without a database", () => {
  it("does nothing during next build", async () => {
    const log = silent();
    await expect(migrateOnStart({ NEXT_PHASE: "phase-production-build", NODE_ENV: "production" }, undefined, log)).resolves.toEqual({ state: "skipped" });
    expect(log.info).not.toHaveBeenCalled();
    expect(log.error).not.toHaveBeenCalled();
  });

  it("keeps serving in production and records the error for /api/health", async () => {
    const log = silent();
    const status = await migrateOnStart({ NODE_ENV: "production" }, undefined, log);
    expect(status).toEqual({ state: "failed", error: expect.stringContaining("DATABASE_URL is required") });
    expect(getMigrationStatus()).toEqual(status);
    expect(log.error).toHaveBeenCalledWith(expect.stringContaining("DATABASE_URL is required"));
  });

  it("only warns in development, so pages without a database still work", async () => {
    const log = silent();
    await expect(migrateOnStart({ NODE_ENV: "development" }, undefined, log)).resolves.toMatchObject({ state: "failed" });
    expect(log.warn).toHaveBeenCalledWith(expect.stringContaining("DATABASE_URL is required"));
  });
});
