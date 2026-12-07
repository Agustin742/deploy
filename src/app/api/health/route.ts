import { connection } from "next/server";
import { requireOwnerSession } from "@/features/auth/infrastructure/session";
import { getMigrationStatus } from "@/shared/db/migrate-on-start";

/**
 * Whether this server start applied its migrations. Anyone sees the state; only an owner sees the
 * error, which can name the database user or host.
 */
export async function GET() {
  // The status belongs to this server start: never prerender it at build time.
  await connection();
  const status = getMigrationStatus();
  const body =
    status.state === "failed" && !(await requireOwnerSession().catch(() => null))
      ? { migrations: { state: "failed" } }
      : { migrations: status };
  return Response.json(body, {
    status: status.state === "failed" ? 503 : 200,
    headers: { "Cache-Control": "no-store" },
  });
}
