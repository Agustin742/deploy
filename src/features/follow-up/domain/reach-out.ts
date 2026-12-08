import type { MemberSummary } from "@/features/admin-metrics/domain/overview";

/** A logged contact takes the member off the reach-out list for this many days. */
export const CONTACT_SNOOZE_DAYS = 7;

const DAY_MS = 86_400_000;

export interface ReachOutEntry {
  member: MemberSummary;
  /** Days since the last logged contact, null when nobody logged one. */
  daysSinceContact: number | null;
}

/**
 * Who a recruiter should write to now: every member whose health is not on track, unless someone
 * logged a contact with them in the last `CONTACT_SNOOZE_DAYS` days. Keeps the overview's order
 * (members needing attention first, longest away first).
 */
export function computeReachOut(members: MemberSummary[], lastContacts: ReadonlyMap<string, Date>, now: Date): ReachOutEntry[] {
  return members.flatMap((member) => {
    if (member.health === "on_track") return [];
    const contact = lastContacts.get(member.id);
    const daysSinceContact = contact ? Math.floor((now.getTime() - contact.getTime()) / DAY_MS) : null;
    if (daysSinceContact !== null && daysSinceContact < CONTACT_SNOOZE_DAYS) return [];
    return [{ member, daysSinceContact }];
  });
}
