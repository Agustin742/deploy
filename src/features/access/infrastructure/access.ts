import "server-only";
import { getDb } from "@/shared/db/get-db";
import { normalizeEmail } from "../domain/email";
import type { Role } from "../domain/role";
import { findAllowed } from "./allowlist-repository";
import { readOwnerEmails } from "./owner-env";

/** Whether the email belongs to an owner (OWNER_EMAILS). */
export function isOwnerEmail(email: string): boolean {
  return readOwnerEmails().includes(normalizeEmail(email));
}

/** The single access rule: owners are always allowed, everyone else must be on the list. Null means no access. */
export async function roleOf(email: string): Promise<Role | null> {
  if (isOwnerEmail(email)) return "owner";
  return (await findAllowed(getDb(), email))?.role ?? null;
}

export async function isEmailAllowed(email: string): Promise<boolean> {
  return (await roleOf(email)) !== null;
}
