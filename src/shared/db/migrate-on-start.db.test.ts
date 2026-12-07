import { sql } from "drizzle-orm";
import type { MigrationMeta } from "drizzle-orm/migrator";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createDb, type DbHandle } from "./client";
import { migrateOnStart } from "./migrate-on-start";
import { MIGRATIONS } from "./migrations.generated";
import { testDatabaseUrl } from "./testing/test-db";

const silent = () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn() });

/** `when` of the newest real migration; probe migrations are recorded after it. */
const LAST_REAL_MIGRATION = MIGRATIONS.at(-1)!.folderMillis;

/** The real migrations plus one extra migration with the given SQL. */
function withExtraMigration(statement: string): MigrationMeta[] {
  return [...MIGRATIONS, { sql: [statement], bps: true, folderMillis: LAST_REAL_MIGRATION + 1000, hash: "probe" }];
}

describe("migrateOnStart against a real MySQL", () => {
  let handle: DbHandle;
  const env = () => ({ DATABASE_URL: testDatabaseUrl(), NODE_ENV: "production" });

  const count = async () => {
    const [rows] = await handle.db.execute(sql`select count(*) as n from __drizzle_migrations`);
    return Number((rows as unknown as Array<{ n: number }>)[0].n);
  };
  const tableExists = async (name: string) => {
    const [rows] = await handle.db.execute(
      sql`select count(*) as n from information_schema.tables where table_schema = database() and table_name = ${name}`,
    );
    return Number((rows as unknown as Array<{ n: number }>)[0].n) === 1;
  };

  beforeAll(() => {
    handle = createDb(testDatabaseUrl());
  });

  afterEach(async () => {
    // Leave the shared database as global-setup migrated it, even when an assertion failed.
    await handle.db.execute(sql`drop table if exists probe_table`);
    await handle.db.execute(sql`delete from __drizzle_migrations where created_at > ${LAST_REAL_MIGRATION}`);
  });

  afterAll(async () => {
    await handle.close();
  });

  it("changes nothing when the database is up to date", async () => {
    const before = await count();
    const log = silent();
    await expect(migrateOnStart(env(), MIGRATIONS, log)).resolves.toEqual({ state: "ok" });
    expect(await count()).toBe(before);
    expect(log.info).toHaveBeenCalledWith("[db] migrations up to date");
  });

  it("applies a pending migration once and records it", async () => {
    const migrations = withExtraMigration("CREATE TABLE `probe_table` (`id` int NOT NULL, CONSTRAINT `probe_table_id` PRIMARY KEY(`id`));");
    const before = await count();

    await migrateOnStart(env(), migrations, silent());
    expect(await tableExists("probe_table")).toBe(true);
    expect(await count()).toBe(before + 1);

    // A second start finds nothing pending.
    await migrateOnStart(env(), migrations, silent());
    expect(await count()).toBe(before + 1);
  });

  it("reports a failed migration without recording it or stopping the start", async () => {
    const log = silent();
    const before = await count();

    const status = await migrateOnStart(env(), withExtraMigration("CREATE TABLE `probe_table` (this is not sql);"), log);
    expect(status).toEqual({ state: "failed", error: expect.stringContaining("cause: You have an error in your SQL syntax") });
    expect(log.error).toHaveBeenCalledWith(expect.stringContaining("[db] migrations failed"));
    expect(await count()).toBe(before);
  });
});
