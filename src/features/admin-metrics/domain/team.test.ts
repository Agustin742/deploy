import { describe, expect, it } from "vitest";
import { computeOverview, type OverviewInput } from "./overview";
import { computeTeam, filterByMentor, parseMentorFilter } from "./team";

const NOW = new Date("2026-12-07T12:00:00");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000);

const member = (id: string, mentorEmail: string | null, lastSessionAt: Date | null) => ({
  id,
  name: id,
  email: `${id}@x.com`,
  joinedAt: daysAgo(60),
  lastSessionAt,
  goal: 0,
  mentorEmail,
});

const input: OverviewInput = {
  members: [
    member("ana", "admin@x.com", daysAgo(1)),
    member("bea", "admin@x.com", daysAgo(20)),
    member("carla", null, daysAgo(2)),
  ],
  invitedPending: 0,
  apps: [],
  events: [
    { userId: "u-admin", type: "login", createdAt: daysAgo(3) },
    { userId: "u-admin", type: "login", createdAt: daysAgo(40) },
    { userId: "ana", type: "login", createdAt: daysAgo(1) },
  ],
};

const admins = [
  { email: "admin@x.com", userId: "u-admin", name: "Admin", lastSessionAt: daysAgo(5) },
  { email: "new@x.com", userId: null, name: null, lastSessionAt: null },
];

describe("team", () => {
  it("carries each member's mentor into the overview", () => {
    const o = computeOverview(input, NOW);
    expect(Object.fromEntries(o.members.map((m) => [m.id, m.mentorEmail]))).toEqual({
      ana: "admin@x.com",
      bea: "admin@x.com",
      carla: null,
    });
  });

  it("summarizes each admin: members followed, how they are doing, and the admin's own activity", () => {
    const team = computeTeam(admins, computeOverview(input, NOW).members, input.events, NOW);
    expect(team.admins).toEqual([
      {
        email: "admin@x.com",
        name: "Admin",
        members: 2,
        active7: 1,
        // ana came back yesterday but has sent nothing in 60 days.
        needAttention: 1,
        inactive: 1,
        lastSeenAt: daysAgo(3).toISOString(),
        daysInactive: 3,
        logins30: 1,
      },
      {
        email: "new@x.com",
        name: null,
        members: 0,
        active7: 0,
        needAttention: 0,
        inactive: 0,
        lastSeenAt: null,
        daysInactive: null,
        logins30: 0,
      },
    ]);
    expect(team.ownerPool).toBe(1);
  });

  it("filters members by mentor: everyone, the owner's pool or one admin", () => {
    const members = computeOverview(input, NOW).members;
    expect(filterByMentor(input.members, "todos").map((m) => m.id)).toEqual(["ana", "bea", "carla"]);
    expect(filterByMentor(input.members, "owner").map((m) => m.id)).toEqual(["carla"]);
    expect(filterByMentor(input.members, "admin@x.com").map((m) => m.id)).toEqual(["ana", "bea"]);
    expect(members).toHaveLength(3);
  });

  it("accepts only known admins as a mentor filter", () => {
    const emails = admins.map((a) => a.email);
    expect(parseMentorFilter("owner", emails)).toBe("owner");
    expect(parseMentorFilter("ADMIN@x.com", emails)).toBe("admin@x.com");
    expect(parseMentorFilter("intruso@x.com", emails)).toBe("todos");
    expect(parseMentorFilter(["owner"], emails)).toBe("todos");
    expect(parseMentorFilter(undefined, emails)).toBe("todos");
    expect(parseMentorFilter(" ADMIN@X.COM ", emails)).toBe("admin@x.com");
  });
});
