import { normalizeEmail } from "@/features/access/domain/email";
import type { EventRow, MemberRow, MemberSummary } from "./overview";

const DAY_MS = 86_400_000;

/** An admin as the owner sees them; `userId` is null until the admin signs up. */
export interface AdminRow {
  email: string;
  userId: string | null;
  name: string | null;
  lastSessionAt: Date | null;
}

/** Counts only, like the rest of Métricas. */
export interface AdminActivity {
  email: string;
  name: string | null;
  /** Members this admin follows, and how many of them are active, need attention or are inactive. */
  members: number;
  active7: number;
  needAttention: number;
  inactive: number;
  /** The admin's own last activity, ISO; null when they never signed in. */
  lastSeenAt: string | null;
  daysInactive: number | null;
  logins30: number;
}

export interface Team {
  admins: AdminActivity[];
  /** Members with no admin: the owner follows them. */
  ownerPool: number;
}

/** `?mentor=` value: everyone, the owner's own pool, or one admin's normalized email. */
export type MentorFilter = "todos" | "owner" | string;

export function parseMentorFilter(raw: unknown, adminEmails: string[]): MentorFilter {
  if (raw === "owner") return "owner";
  if (typeof raw !== "string") return "todos";
  const email = normalizeEmail(raw);
  return adminEmails.includes(email) ? email : "todos";
}

export function filterByMentor<T extends Pick<MemberRow, "mentorEmail">>(members: T[], mentor: MentorFilter): T[] {
  if (mentor === "todos") return members;
  if (mentor === "owner") return members.filter((m) => !m.mentorEmail);
  return members.filter((m) => m.mentorEmail === mentor);
}

/** One row per admin, in the order given, plus the size of the owner's own pool. */
export function computeTeam(admins: AdminRow[], members: MemberSummary[], events: EventRow[], now: Date): Team {
  const since30 = now.getTime() - 30 * DAY_MS;
  return {
    admins: admins.map((a) => {
      const own = members.filter((m) => m.mentorEmail === a.email);
      const ownEvents = a.userId ? events.filter((e) => e.userId === a.userId) : [];
      const times = [a.lastSessionAt, ...ownEvents.map((e) => e.createdAt)].filter((d): d is Date => d !== null).map((d) => d.getTime());
      const lastSeen = times.length ? Math.max(...times) : null;
      return {
        email: a.email,
        name: a.name,
        members: own.length,
        active7: own.filter((m) => m.daysInactive !== null && m.daysInactive <= 7).length,
        needAttention: own.filter((m) => m.health === "attention").length,
        inactive: own.filter((m) => m.health === "inactive").length,
        lastSeenAt: lastSeen === null ? null : new Date(lastSeen).toISOString(),
        daysInactive: lastSeen === null ? null : Math.floor((now.getTime() - lastSeen) / DAY_MS),
        logins30: ownEvents.filter((e) => e.type === "login" && e.createdAt.getTime() >= since30).length,
      };
    }),
    ownerPool: members.filter((m) => !m.mentorEmail).length,
  };
}
