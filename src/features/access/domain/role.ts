/**
 * Who someone is in the program. Owners come from `OWNER_EMAILS`; admins and members are rows of the
 * allowlist. A member belongs to one mentor (the admin who enabled them, or the one the owner chose);
 * a null mentor means the owner's own pool.
 */
export type Role = "owner" | "admin" | "member";
export type ListedRole = Exclude<Role, "owner">;
/** Roles that can open the admin panel. */
export type StaffRole = Exclude<Role, "member">;

export const LISTED_ROLES: readonly ListedRole[] = ["member", "admin"];

export function isListedRole(value: unknown): value is ListedRole {
  return value === "member" || value === "admin";
}

export function isStaff(role: Role | null): role is StaffRole {
  return role === "owner" || role === "admin";
}

export interface Actor {
  email: string;
  role: StaffRole;
}

export interface Entry {
  email: string;
  role: ListedRole;
  mentorEmail: string | null;
}

/** Owners manage every entry; an admin manages only the members assigned to them. */
export function canManage(actor: Actor, entry: Entry): boolean {
  if (actor.role === "owner") return true;
  return entry.role === "member" && entry.mentorEmail === actor.email;
}

/** The mentor a new entry gets: admins keep what they add, owners add to their own pool. */
export function mentorForNew(actor: Actor): string | null {
  return actor.role === "admin" ? actor.email : null;
}
