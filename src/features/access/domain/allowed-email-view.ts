import type { ListedRole } from "./role";

/** An allowlist entry as the admin UI sees it (serializable: dates travel as ISO strings). */
export interface AllowedEmailView {
  email: string;
  addedBy: string | null;
  createdAt: string;
  role: ListedRole;
  /** Admin who follows this member; null means the owner's pool. */
  mentorEmail: string | null;
}

export type AdminError = "forbidden" | "invalid_email" | "invalid_role" | "invalid_mentor" | "taken" | "coach_full" | "still_charging" | "failed";

export type AdminResult = { ok: true; emails: AllowedEmailView[] } | { ok: false; error: AdminError };
