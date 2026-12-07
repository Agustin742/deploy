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
    // The ones who need attention first.
    expect(o.members.map((m) => m.id)).toEqual(["caro", "beto", "ana"]);
  });

  it("lists a member who never came back first, with no last activity", () => {
    const o = computeOverview(input({ members: [member("ana", { lastSessionAt: daysAgo(1) }), member("beto")] }), NOW);
    expect(o.members[0]).toMatchObject({ id: "beto", lastSeenAt: null, daysInactive: null });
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
});
