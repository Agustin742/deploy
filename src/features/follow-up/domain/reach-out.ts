import type { MemberSummary } from "@/features/admin-metrics/domain/overview";

/** A logged contact takes the member off the reach-out list for this many days. */
export const CONTACT_SNOOZE_DAYS = 7;

const DAY_MS = 86_400_000;

export interface ReachOutEntry {
  member: MemberSummary;
  /** Days since the last logged contact, null when nobody logged one. */
  daysSinceContact: number | null;
  /** The member asked for help after their last logged contact. */
  askedForHelp: boolean;
}

/**
 * Who a recruiter should write to now. First every member who asked for help after their last logged
 * contact, whatever their health; then every member whose health is not on track, unless someone logged a
 * contact with them in the last `CONTACT_SNOOZE_DAYS` days. Each group keeps the overview's order
 * (members needing attention first, longest away first).
 */
export function computeReachOut(
  members: MemberSummary[],
  lastContacts: ReadonlyMap<string, Date>,
  now: Date,
  lastHelps: ReadonlyMap<string, Date> = new Map(),
): ReachOutEntry[] {
  const entries = members.flatMap((member) => {
    const contact = lastContacts.get(member.id);
    const help = lastHelps.get(member.id);
    const askedForHelp = help !== undefined && (contact === undefined || help > contact);
    const daysSinceContact = contact ? Math.floor((now.getTime() - contact.getTime()) / DAY_MS) : null;
    if (!askedForHelp) {
      if (member.health === "on_track") return [];
      if (daysSinceContact !== null && daysSinceContact < CONTACT_SNOOZE_DAYS) return [];
    }
    return [{ member, daysSinceContact, askedForHelp }];
  });
  return [...entries.filter((e) => e.askedForHelp), ...entries.filter((e) => !e.askedForHelp)];
}
