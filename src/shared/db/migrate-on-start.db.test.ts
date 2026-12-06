import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { sql } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createDb, type DbHandle } from "./client";
import { MIGRATIONS_FOLDER, migrateOnStart } from "./migrate-on-start";
import { testDatabaseUrl } from "./testing/test-db";

const silent = () => ({ info: vi.fn(), warn: vi.fn() });

interface Journal {
  entries: Array<{ idx: number; version: string; when: number; tag: string; breakpoints: boolean }>;
}

const readJournal = (dir: string): Journal =>
  JSON.parse(readFileSync(path.join(dir, "meta", "_journal.json"), "utf8")) as Journal;

/** `when` of the newest real migration; probe migrations are recorded after it. */
const LAST_REAL_MIGRATION = readJournal(MIGRATIONS_FOLDER).entries.at(-1)!.when;

/** A copy of the real migrations folder plus one extra migration with the given SQL. */
function folderWithExtraMigration(statement: string): string {
  const dir = mkdtempSync(path.join(tmpdir(), "dyc-migrations-"));
  cpSync(MIGRATIONS_FOLDER, dir, { recursive: true });
  const journalPath = path.join(dir, "meta", "_journal.json");
  const journal = readJournal(dir);
  const last = journal.entries[journal.entries.length - 1];
  const tag = `${String(last.idx + 1).padStart(4, "0")}_probe`;
  journal.entries.push({ ...last, idx: last.idx + 1, when: last.when + 1000, tag });
  writeFileSync(journalPath, JSON.stringify(journal));
  writeFileSync(path.join(dir, `${tag}.sql`), statement);
  return dir;
}

describe("migrateOnStart against a real MySQL", () => {
  let handle: DbHandle;
  const dirs: string[] = [];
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
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  afterAll(async () => {
    await handle.close();
  });

  it("changes nothing when the database is up to date", async () => {
    const before = await count();
    const log = silent();
    await migrateOnStart(env(), MIGRATIONS_FOLDER, log);
    expect(await count()).toBe(before);
    expect(log.info).toHaveBeenCalledWith("[db] migrations up to date");
  });

  it("applies a pending migration once and records it", async () => {
    const dir = folderWithExtraMigration("CREATE TABLE `probe_table` (`id` int NOT NULL, CONSTRAINT `probe_table_id` PRIMARY KEY(`id`));");
    dirs.push(dir);
    const before = await count();

    await migrateOnStart(env(), dir, silent());
    expect(await tableExists("probe_table")).toBe(true);
    expect(await count()).toBe(before + 1);

    // A second start finds nothing pending.
    await migrateOnStart(env(), dir, silent());
    expect(await count()).toBe(before + 1);
  });

  it("fails the production start when a migration fails", async () => {
    const dir = folderWithExtraMigration("CREATE TABLE `probe_table` (this is not sql);");
    dirs.push(dir);
    const before = await count();

    await expect(migrateOnStart(env(), dir, silent())).rejects.toThrow();
    expect(await count()).toBe(before);
  });
});
