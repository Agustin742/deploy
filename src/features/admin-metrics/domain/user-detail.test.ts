import { describe, expect, it } from "vitest";
import { newApp } from "@/features/applications/domain/applications";
import { blank } from "@/features/state/domain/state";
import type { AppState } from "@/features/state/domain/types";
import { computeUserDetail } from "./user-detail";

const NOW = new Date("2026-12-09T12:00:00"); // Wednesday; the week starts on 2026-12-07
const TODAY = "2026-12-09";

describe("computeUserDetail", () => {
  it("is empty-friendly for a blank state", () => {
    const d = computeUserDetail(blank(), [], NOW);
    expect(d.weeks).toHaveLength(12);
    expect(d.weeks.at(-1)).toEqual({ monday: "2026-12-07", sent: 0, logins: 0, cvUploads: 0, reports: 0 });
    expect(d.totals).toEqual({ logins: 0, cvUploads: 0, reports: 0 });
    expect(d.onboarding).toEqual({ cv: false, headline: false, goal: false, base: false, brand: false, modules: 0, modulesTotal: 8 });
    expect(d.interviews).toEqual([]);
    expect(d.summary.totalApps).toBe(0);
    expect(d.status).toMatchObject({ health: "inactive", reason: "never_back", daysInactive: null, furthest: null });
  });

  it("gives the member the same health, stages and pace as the overview", () => {
    const state: AppState = {
      ...blank(),
      goal: 31,
      apps: [
        newApp({ id: "a", fecha: "2026-12-08", estado: "Entrevista" }, TODAY),
        newApp({ id: "b", fecha: "2026-12-02", estado: "Postulado" }, TODAY),
      ],
    };
    const d = computeUserDetail(state, [{ type: "login", createdAt: new Date("2026-12-07T12:00:00") }], NOW, {
      joinedAt: new Date("2026-11-01T12:00:00"),
      lastSessionAt: new Date("2026-12-08T12:00:00"),
    });
    // Goal 31 on day 9: 9 expected, 2 sent is below half of it.
    expect(d.status).toEqual({
      health: "attention",
      reason: "behind_goal",
      daysInactive: 1,
      stages: { draft: 0, waiting: 1, active: 1, offer: 0, rejected: 0 },
      furthest: "Entrevista",
      goal: 31,
      sentThisMonth: 2,
      expectedByNow: 9,
    });
  });

  it("buckets sent applications and events by week", () => {
    const state: AppState = {
      ...blank(),
      apps: [
        newApp({ id: "a", fecha: "2026-12-08", estado: "Postulado" }, TODAY),
        newApp({ id: "b", fecha: "2026-12-01", estado: "Entrevista" }, TODAY),
        newApp({ id: "c", fecha: "2026-12-08", estado: "Por postular" }, TODAY),
      ],
    };
    const d = computeUserDetail(
      state,
      [
        { type: "login", createdAt: new Date("2026-12-08T09:00:00") },
        { type: "login", createdAt: new Date("2026-12-02T09:00:00") },
        { type: "cv_upload", createdAt: new Date("2026-12-07T09:00:00") },
        { type: "report_saved", createdAt: new Date("2026-01-01T09:00:00") },
      ],
      NOW,
    );
    expect(d.weeks.at(-1)).toEqual({ monday: "2026-12-07", sent: 1, logins: 1, cvUploads: 1, reports: 0 });
    expect(d.weeks.at(-2)).toEqual({ monday: "2026-11-30", sent: 1, logins: 1, cvUploads: 0, reports: 0 });
    // Totals are all-time, including events older than the chart.
    expect(d.totals).toEqual({ logins: 2, cvUploads: 1, reports: 1 });
  });

  it("counts interviews by stage, objectives by status, onboarding and records, without free text", () => {
    const base = blank();
    const state: AppState = {
      ...base,
      profile: { ...base.profile, cv: "Mi CV privado de Ana, frontend developer con React, TypeScript, HTML, CSS y git. Trabajo en equipo.", headline: "Dev" },
      goal: 10,
      goalSet: true,
      base: { ...base.base, sintesis: "algo" },
      mods: { ...base.mods, marca: true, ia: true },
      apps: [
        {
          ...newApp({ id: "a", estado: "Entrevista" }, TODAY),
          entrevistas: [
            { id: "i1", etapa: "RRHH", preguntas: "secreto" },
            { id: "i2", etapa: "Técnica" },
            { id: "i3", etapa: "RRHH" },
            { id: "i4", etapa: "" },
          ],
        },
      ],
      objetivos: [
        { ...({} as AppState["objetivos"][number]), id: "o1", estado: "Hecho" },
        { ...({} as AppState["objetivos"][number]), id: "o2", estado: "Hecho" },
        { ...({} as AppState["objetivos"][number]), id: "o3", estado: "" },
      ],
      posts: [{ id: "p" } as AppState["posts"][number]],
    };
    const d = computeUserDetail(state, [], NOW);
    expect(d.interviews).toEqual([
      { name: "RRHH", count: 2 },
      { name: "Sin etapa", count: 1 },
      { name: "Técnica", count: 1 },
    ]);
    expect(d.objectives).toEqual([
      { name: "Hecho", count: 2 },
      { name: "Sin estado", count: 1 },
    ]);
    expect(d.onboarding).toEqual({ cv: true, headline: true, goal: true, base: true, brand: false, modules: 2, modulesTotal: 8 });
    expect(d.records.posts).toBe(1);
    expect(JSON.stringify(d)).not.toContain("secreto");
    expect(JSON.stringify(d)).not.toContain("Mi CV privado");
  });

  it("counts the days of the current month with at least one platform checked", () => {
    const state: AppState = { ...blank(), checks: { "2026-12": { linkedin: [1, 3], bumeran: [3, 9] }, "2026-11": { linkedin: [5] } } };
    expect(computeUserDetail(state, [], NOW).searchDaysThisMonth).toBe(3);
  });

  it("gives the progress per area of the current month, weekly and monthly objectives together", () => {
    const o = (patch: Partial<AppState["objetivos"][number]>) => ({ ...({} as AppState["objetivos"][number]), ...patch });
    const state: AppState = {
      ...blank(),
      objetivos: [
        o({ id: "w1", periodo: "Semanal", semana: "2026-12-07", variable: "Mejora continua", estado: "Hecho" }),
        o({ id: "w2", periodo: "Semanal", semana: "2026-12-07", variable: "Mejora continua", estado: "Pendiente" }),
        o({ id: "m1", periodo: "Mensual", mes: "2026-12", variable: "Networking estratégico", estado: "Hecho" }),
        o({ id: "old", periodo: "Semanal", semana: "2026-11-23", variable: "Mejora continua", estado: "Hecho" }),
        o({ id: "nov", periodo: "Mensual", mes: "2026-11", variable: "Inglés", estado: "Hecho" }),
      ],
    };
    expect(computeUserDetail(state, [], NOW).areas).toEqual([
      { name: "Networking estratégico", done: 1, total: 1, pct: 100 },
      { name: "Mejora continua", done: 1, total: 2, pct: 50 },
    ]);
  });
});
