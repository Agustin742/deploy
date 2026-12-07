import { describe, expect, it } from "vitest";
import { expectedByNow, furthestStatus, healthOf, stageCounts } from "./health";

const DEC_20 = new Date("2026-12-20T12:00:00"); // day 20 of 31

describe("healthOf", () => {
  const ok = { daysInactive: 0, goal: 0, sentThisMonth: 0, sentTotal: 1, daysSinceJoined: 30 };

  it("is inactive when the member never came back or has been away more than 14 days", () => {
    expect(healthOf({ ...ok, daysInactive: null }, DEC_20)).toEqual({ health: "inactive", reason: "never_back" });
    expect(healthOf({ ...ok, daysInactive: 15 }, DEC_20)).toEqual({ health: "inactive", reason: "inactive" });
  });

  it("needs attention after 7 to 14 days away", () => {
    expect(healthOf({ ...ok, daysInactive: 14 }, DEC_20)).toEqual({ health: "attention", reason: "away" });
    expect(healthOf({ ...ok, daysInactive: 7 }, DEC_20)).toEqual({ health: "attention", reason: "away" });
    expect(healthOf({ ...ok, daysInactive: 6 }, DEC_20).health).toBe("on_track");
  });

  it("needs attention below half of the monthly pace, and only with a goal", () => {
    // Goal 10 on day 20 of 31: about 6.5 expected, so fewer than 3 sent is behind.
    expect(healthOf({ ...ok, daysInactive: 1, goal: 10, sentThisMonth: 2 }, DEC_20)).toEqual({ health: "attention", reason: "behind_goal" });
    expect(healthOf({ ...ok, daysInactive: 1, goal: 10, sentThisMonth: 3 }, DEC_20)).toEqual({ health: "on_track", reason: null });
    expect(healthOf({ ...ok, daysInactive: 1, goal: 0, sentThisMonth: 0 }, DEC_20).health).toBe("on_track");
  });

  it("does not flag anyone early in the month", () => {
    expect(healthOf({ ...ok, daysInactive: 1, goal: 8, sentThisMonth: 0 }, new Date("2026-12-03T12:00:00")).health).toBe("on_track");
  });

  it("needs attention when an active member never sent an application, after a first week", () => {
    expect(healthOf({ ...ok, sentTotal: 0, daysSinceJoined: 7 }, DEC_20)).toEqual({ health: "attention", reason: "no_apps" });
    expect(healthOf({ ...ok, sentTotal: 0, daysSinceJoined: 6 }, DEC_20).health).toBe("on_track");
  });
});

describe("expectedByNow", () => {
  it("spreads the goal evenly over the month", () => {
    expect(expectedByNow(31, DEC_20)).toBe(20);
    expect(expectedByNow(0, DEC_20)).toBe(0);
  });
});

describe("stageCounts and furthestStatus", () => {
  const apps = ["Por postular", "Postulado", "Sin respuesta", "Entrevista", "Rechazado", "Rechazado", "algo viejo"].map((estado) => ({ estado }));

  it("folds statuses into stages and ignores unknown ones", () => {
    expect(stageCounts(apps)).toEqual({ draft: 1, waiting: 2, active: 1, offer: 0, rejected: 2 });
  });

  it("names the most advanced status reached", () => {
    expect(furthestStatus(apps)).toBe("Entrevista");
    expect(furthestStatus([{ estado: "Oferta" }, { estado: "Postulado" }])).toBe("Oferta");
    expect(furthestStatus([{ estado: "Por postular" }, { estado: "Rechazado" }])).toBeNull();
  });
});
