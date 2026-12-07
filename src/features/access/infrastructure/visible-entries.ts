import type { Database } from "@/shared/db/client";
import type { AllowedEmailView } from "../domain/allowed-email-view";
import type { Actor } from "../domain/role";
import { listAllowed } from "./allowlist-repository";

/** The allowlist entries the actor may see: everything for an owner, their own members for an admin. */
export async function visibleEntries(db: Database, actor: Actor): Promise<AllowedEmailView[]> {
  const rows = await listAllowed(db, actor.role === "admin" ? { mentorEmail: actor.email } : undefined);
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}
