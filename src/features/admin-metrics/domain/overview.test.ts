import { describe, expect, it } from "vitest";
import { computeOverview, type OverviewInput } from "./overview";

const NOW = new Date("2026-12-07T12:00:00");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000);

const member = (id: string, extra: Partial<OverviewInput["members"][number]> = {}) => ({
  id,
  name: id,
  email: `${id}@example.com`,
  joinedAt: daysAgo(60),
  lastSessionAt: null,
  goal: 0,
  ...extra,
});

const input = (extra: Partial<OverviewInput> = {}): OverviewInput => ({
  members: [],
  invitedPending: 0,
  apps: [],
  events: [],
  ...extra,
});

describe("computeOverview", () => {
  it("is empty-friendly", () => {
    const o = computeOverview(input(), NOW);
    expect(o.totals).toEqual({
      members: 0,
      invitedPending: 0,
      active7: 0,
      active30: 0,
      logins30: 0,
      cvUploads30: 0,
      reports30: 0,
      apps: 0,
      sentThisMonth: 0,
    });
    expect(o.sources).toEqual([]);
    expect(o.members).toEqual([]);
    expect(o.health).toEqual({ on_track: 0, attention: 0, inactive: 0 });
    expect(o.weeks).toHaveLength(8);
    expect(o.weeks.at(-1)).toEqual({ monday: "2026-12-07", sent: 0 });
  });

  it("counts activity from the latest session or event, and events of the last 30 days", () => {
    const o = computeOverview(
      input({
        members: [member("ana", { lastSessionAt: daysAgo(2) }), member("beto"), member("caro", { lastSessionAt: daysAgo(40) })],
        invitedPending: 3,
        events: [
          { userId: "beto", type: "login", createdAt: daysAgo(10) },
          { userId: "beto", type: "cv_upload", createdAt: daysAgo(10) },
          { userId: "ana", type: "report_saved", createdAt: daysAgo(1) },
          { userId: "ana", type: "report_saved", createdAt: daysAgo(31) },
        ],
      }),
      NOW,
    );
    expect(o.totals).toMatchObject({ members: 3, invitedPending: 3, active7: 1, active30: 2, logins30: 1, cvUploads30: 1, reports30: 1 });
    const byId = Object.fromEntries(o.members.map((m) => [m.id, m]));
    expect(byId.ana).toMatchObject({ daysInactive: 1, reports: 2, logins: 0, cvUploads: 0 });
    expect(byId.beto).toMatchObject({ daysInactive: 10, logins: 1, cvUploads: 1 });
    expect(byId.caro).toMatchObject({ daysInactive: 40 });
    // Needing attention first, longest away first (beto away 10 days, ana never sent anything), then inactive (caro).
    expect(o.members.map((m) => m.id)).toEqual(["beto", "ana", "caro"]);
    expect(byId.ana).toMatchObject({ health: "attention", reason: "no_apps" });
  });

  it("lists a member who never came back as inactive, with no last activity, after those on track", () => {
    const o = computeOverview(
      input({
        members: [member("ana", { lastSessionAt: daysAgo(1) }), member("beto")],
        apps: [{ userId: "ana", fecha: "2026-12-01", fuente: "", estado: "Postulado" }],
      }),
      NOW,
    );
    expect(o.members.map((m) => m.id)).toEqual(["beto", "ana"]);
    expect(o.members[0]).toMatchObject({ id: "beto", lastSeenAt: null, daysInactive: null, health: "inactive", reason: "never_back" });
  });

  it("sums applications per member and for the program, with monthly goal progress and response rate", () => {
    const apps = [
      { userId: "ana", fecha: "2026-12-01", fuente: "LinkedIn", estado: "Postulado" },
      { userId: "ana", fecha: "2026-12-03", fuente: "LinkedIn", estado: "Entrevista" },
      { userId: "ana", fecha: "2026-11-20", fuente: "Bumeran", estado: "Rechazado" },
      { userId: "ana", fecha: "2026-12-05", fuente: "", estado: "Por postular" },
      { userId: "beto", fecha: "2026-12-02", fuente: "", estado: "Sin respuesta" },
    ];
    const o = computeOverview(input({ members: [member("ana", { goal: 4 }), member("beto")], apps }), NOW);
    expect(o.totals).toMatchObject({ apps: 5, sentThisMonth: 3 });
    expect(o.sources.map(({ name, count }) => ({ name, count }))).toEqual([
      { name: "LinkedIn", count: 2 },
      { name: "Bumeran", count: 1 },
      { name: "Sin fuente", count: 1 },
    ]);
    expect(o.states.find((s) => s.estado === "Postulado")?.count).toBe(1);
    const ana = o.members.find((m) => m.id === "ana");
    expect(ana).toMatchObject({ apps: 4, sentThisMonth: 2, goal: 4, goalPct: 50, responseRate: 67 });
    expect(o.members.find((m) => m.id === "beto")).toMatchObject({ goalPct: null, responseRate: 0 });
  });

  it("ignores rows of users that are not members (owners)", () => {
    const o = computeOverview(
      input({
        members: [member("ana")],
        apps: [{ userId: "owner", fecha: "2026-12-01", fuente: "x", estado: "Postulado" }],
        events: [{ userId: "owner", type: "login", createdAt: daysAgo(1) }],
      }),
      NOW,
    );
    expect(o.totals).toMatchObject({ apps: 0, logins30: 0, active7: 0 });
  });

  it("gives each member a health, their stages and best step, and counts health and weekly volume for the program", () => {
    const o = computeOverview(
      input({
        members: [member("ana", { lastSessionAt: daysAgo(1), goal: 8 }), member("beto", { lastSessionAt: daysAgo(9) }), member("caro")],
        apps: [
          { userId: "ana", fecha: "2026-12-07", fuente: "LinkedIn", estado: "Entrevista" },
          { userId: "ana", fecha: "2026-12-01", fuente: "LinkedIn", estado: "Postulado" },
          { userId: "ana", fecha: "2026-11-30", fuente: "LinkedIn", estado: "Rechazado" },
          { userId: "beto", fecha: "2026-12-05", fuente: "", estado: "Por postular" },
        ],
      }),
      NOW,
    );
    const byId = Object.fromEntries(o.members.map((m) => [m.id, m]));
    expect(byId.ana).toMatchObject({
      health: "on_track",
      reason: null,
      furthest: "Entrevista",
      expectedByNow: 2,
      stages: { draft: 0, waiting: 1, active: 1, offer: 0, rejected: 1 },
    });
    expect(byId.beto).toMatchObject({ health: "attention", reason: "away", furthest: null });
    expect(byId.caro).toMatchObject({ health: "inactive", reason: "never_back" });
    expect(o.health).toEqual({ on_track: 1, attention: 1, inactive: 1 });
    expect(o.stages).toEqual({ draft: 1, waiting: 1, active: 1, offer: 0, rejected: 1 });
    // Weeks start on Monday: Dec 7 is the current week, Nov 30 and Dec 1 the one before. Unsent ones do not count.
    expect(o.weeks.slice(-2)).toEqual([
      { monday: "2026-11-30", sent: 2 },
      { monday: "2026-12-07", sent: 1 },
    ]);
  });
});
