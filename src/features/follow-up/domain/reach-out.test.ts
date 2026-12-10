import { describe, expect, it } from "vitest";
import { computeOverview } from "@/features/admin-metrics/domain/overview";
import { computeReachOut, CONTACT_SNOOZE_DAYS } from "./reach-out";

const NOW = new Date("2026-12-08T12:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000);

const members = computeOverview(
  {
    members: [
      { id: "ok", name: "En ritmo", email: "ok@example.com", joinedAt: daysAgo(3), lastSessionAt: NOW, goal: 0 },
      { id: "away", name: "Lejos", email: "away@example.com", joinedAt: daysAgo(60), lastSessionAt: daysAgo(9), goal: 0 },
      { id: "gone", name: "Inactivo", email: "gone@example.com", joinedAt: daysAgo(90), lastSessionAt: daysAgo(30), goal: 0 },
      { id: "never", name: "Nunca", email: "never@example.com", joinedAt: daysAgo(10), lastSessionAt: null, goal: 0 },
    ],
    invitedPending: 0,
    apps: [
      { userId: "away", fecha: "2026-11-01", fuente: "LinkedIn", estado: "Postulado" },
      { userId: "gone", fecha: "2026-10-01", fuente: "LinkedIn", estado: "Postulado" },
    ],
    events: [],
  },
  NOW,
).members;

describe("computeReachOut", () => {
  it("lists every member who is not on track, in the overview's order, with their last contact", () => {
    const list = computeReachOut(members, new Map([["gone", daysAgo(20)]]), NOW);
    expect(list.map((e) => [e.member.id, e.daysSinceContact])).toEqual([
      ["away", null],
      ["never", null],
      ["gone", 20],
    ]);
  });

  it(`leaves out members contacted in the last ${CONTACT_SNOOZE_DAYS} days`, () => {
    const contacts = new Map([
      ["away", daysAgo(CONTACT_SNOOZE_DAYS - 1)],
      ["gone", daysAgo(CONTACT_SNOOZE_DAYS)],
    ]);
    expect(computeReachOut(members, contacts, NOW).map((e) => e.member.id)).toEqual(["never", "gone"]);
  });

  it("lists first, even on track, a member who asked for help after their last contact", () => {
    const contacts = new Map([
      ["ok", daysAgo(3)],
      ["gone", daysAgo(1)],
    ]);
    const helps = new Map([
      ["ok", daysAgo(1)],
      ["gone", daysAgo(2)],
    ]);
    const list = computeReachOut(members, contacts, NOW, helps);
    expect(list.map((e) => [e.member.id, e.askedForHelp])).toEqual([
      ["ok", true],
      ["away", false],
      ["never", false],
    ]);
  });

  it("a request for help made inside the contact snooze still lists the member", () => {
    const list = computeReachOut(members, new Map([["gone", daysAgo(2)]]), NOW, new Map([["gone", daysAgo(1)]]));
    expect(list[0]).toMatchObject({ member: { id: "gone" }, askedForHelp: true, daysSinceContact: 2 });
  });

  it("keeps a request for help listed while nobody has logged a contact", () => {
    const list = computeReachOut(members, new Map(), NOW, new Map([["gone", daysAgo(10)]]));
    expect(list[0]).toMatchObject({ member: { id: "gone" }, askedForHelp: true, daysSinceContact: null });
  });

  it("is empty when everyone is on track", () => {
    expect(computeReachOut(members.filter((m) => m.health === "on_track"), new Map(), NOW)).toEqual([]);
  });
});
