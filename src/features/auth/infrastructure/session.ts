import "server-only";
import { headers } from "next/headers";
import { isStaff, type Role, type StaffRole } from "@/features/access/domain/role";
import { roleOf } from "@/features/access/infrastructure/access";
import { getAuth } from "./auth";

type RawSession = NonNullable<Awaited<ReturnType<ReturnType<typeof getAuth>["api"]["getSession"]>>>;

export type AccessState =
  | { state: "anonymous" }
  /** Signed in, but the email can no longer use the app: it was removed or its access ended. */
  | { state: "denied"; email: string }
  | { state: "allowed"; session: RawSession; role: Role };

/**
 * The one place a session is turned into authorization: a valid session whose email is still allowed.
 * Better Auth only gates new sign-ins, so a removed email keeps a live session until this check rejects it.
 */
export async function getAccess(): Promise<AccessState> {
  // Await headers() first: it marks the render as dynamic before any env is read, so `next build` never needs the env.
  const requestHeaders = await headers();
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session) return { state: "anonymous" };
  const role = await roleOf(session.user.email);
  if (!role) return { state: "denied", email: session.user.email };
  return { state: "allowed", session, role };
}

/** The current session if its user may use the app, else null. Use this for every authorization decision. */
export async function requireAllowedSession(): Promise<RawSession | null> {
  const access = await getAccess();
  return access.state === "allowed" ? access.session : null;
}

/**
 * The email of whoever is signed in, even when their access ended. Only for what must stay possible
 * without access, such as cancelling a subscription; never to open the app or its data.
 */
export async function signedInEmail(): Promise<string | null> {
  const access = await getAccess();
  if (access.state === "anonymous") return null;
  return access.state === "allowed" ? access.session.user.email : access.email;
}

/** The current session only when its user is an owner (OWNER_EMAILS) and still allowed; null otherwise. */
export async function requireOwnerSession(): Promise<RawSession | null> {
  const access = await getAccess();
  return access.state === "allowed" && access.role === "owner" ? access.session : null;
}

/** The current session and role when its user is an owner or an admin (both open the admin panel); null otherwise. */
export async function requireStaffSession(): Promise<{ session: RawSession; role: StaffRole } | null> {
  const access = await getAccess();
  return access.state === "allowed" && isStaff(access.role) ? { session: access.session, role: access.role } : null;
}
