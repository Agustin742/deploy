import { drizzle } from "drizzle-orm/mysql2";
import type { MigrationMeta } from "drizzle-orm/migrator";
import { createPool } from "mysql2/promise";
import { readDatabaseUrl } from "./env";
import { MIGRATIONS } from "./migrations.generated";

type Env = Record<string, string | undefined>;
type Log = Pick<Console, "info" | "warn" | "error">;

/** Outcome of this server start, read by `/api/health`: Hostinger keeps no runtime logs. */
export type MigrationStatus =
  | { state: "pending" }
  | { state: "skipped" }
  | { state: "ok" }
  | { state: "failed"; error: string };

/** Kept on globalThis: the instrumentation hook and the route handlers are separate bundles in one process. */
const STATUS_KEY = Symbol.for("deploy-your-career.migration-status");
type StatusHolder = { [STATUS_KEY]?: MigrationStatus };

export function getMigrationStatus(): MigrationStatus {
  return (globalThis as StatusHolder)[STATUS_KEY] ?? { state: "pending" };
}

function record(status: MigrationStatus): MigrationStatus {
  (globalThis as StatusHolder)[STATUS_KEY] = status;
  return status;
}

/** Drizzle wraps driver errors as "Failed query: <sql>"; the reason (access denied, syntax error) is in `cause`. */
function describe(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const cause = error.cause instanceof Error ? ` | cause: ${error.cause.message}` : "";
  return `${error.message.split("\n")[0].trim()}${cause}`;
}

/**
 * Drizzle's public `migrate()` reads the migrations from disk; the embedded list goes straight to the
 * dialect it calls. drizzle-orm is pinned, and the db tests exercise this path.
 */
interface MigratableDb {
  dialect: { migrate(migrations: MigrationMeta[], session: unknown, config: object): Promise<void> };
  session: unknown;
}

/**
 * Applies pending Drizzle migrations when the server starts (called from `src/instrumentation.ts`,
 * which Next awaits before serving requests). Hostinger neither runs migrations on deploy nor
 * exposes MySQL remotely, so the app migrates itself, from migrations embedded in its bundle
 * (`migrations.generated.ts`): Hostinger publishes only the build output, without `drizzle/`.
 *
 * - Skipped during `next build`, which needs no database.
 * - Never throws: a failure is logged and recorded for `/api/health`, and the site keeps serving.
 *   Drizzle applies the pending migrations in one transaction, so a failure records no migration row.
 *
 * Uses its own single-connection pool, closed afterwards, so the app's pool limit is untouched.
 * Assumes one app instance (Hostinger runs one): Drizzle's MySQL migrator takes no lock.
 */
export async function migrateOnStart(
  env: Env = process.env,
  migrations: MigrationMeta[] = MIGRATIONS,
  log: Log = console,
): Promise<MigrationStatus> {
  if (env.NEXT_PHASE === "phase-production-build") return record({ state: "skipped" });
  try {
    const pool = createPool({ uri: readDatabaseUrl(env), charset: "utf8mb4", connectionLimit: 1 });
    try {
      const db = drizzle(pool) as unknown as MigratableDb;
      await db.dialect.migrate(migrations, db.session, {});
    } finally {
      await pool.end();
    }
    log.info("[db] migrations up to date");
    return record({ state: "ok" });
  } catch (error) {
    const message = describe(error);
    if (env.NODE_ENV === "production") log.error(`[db] migrations failed: ${message}`);
    else log.warn(`[db] migrations skipped: ${message}`);
    return record({ state: "failed", error: message });
  }
}
