import { describe, expect, it } from "vitest";
import { newApp } from "@/features/applications/domain/applications";
import type { Application } from "@/features/state/domain/types";
import { addDays } from "@/shared/lib/dates";
import { computeReminders, VISIBLE_REMINDERS } from "./rules";

const TODAY = "2026-12-09";
const ago = (days: number) => addDays(TODAY, -days);
const app = (estado: string, daysInStatus: number, patch: Partial<Application> = {}): Application =>
  newApp({ id: `${estado}-${daysInStatus}`, empresa: "Globant", puesto: "Frontend Dev", estado, estadoDesde: ago(daysInStatus), ...patch }, ago(30));
const kinds = (apps: Application[]) => computeReminders(apps, TODAY).map((r) => r.kind);

describe("computeReminders", () => {
  it.each([
    ["Por postular", 2, []],
    ["Por postular", 3, ["apply"]],
    ["Postulado", 6, []],
    ["Postulado", 7, ["reply"]],
    ["Postulado", 14, ["nudge"]],
    ["Postulado", 21, ["close"]],
    ["En revisión", 7, ["review"]],
    ["Prueba técnica", 5, ["test"]],
    ["Prueba técnica", 12, ["testResult"]],
    ["Oferta", 3, ["offer"]],
    ["Rechazado", 90, []],
    ["Sin respuesta", 90, []],
  ])("%s after %i days asks %j", (estado, days, expected) => {
    expect(kinds([app(estado, days)])).toEqual(expected);
  });

  it("counts from the creation day when the status date is missing (rows from before it existed)", () => {
    const old = newApp({ id: "old", estado: "Postulado", estadoDesde: "" }, ago(8));
    expect(kinds([old])).toEqual(["reply"]);
  });

  it("stays quiet while the application is snoozed, and asks again on the snooze day", () => {
    expect(kinds([app("Postulado", 9, { recordarDesde: addDays(TODAY, 1) })])).toEqual([]);
    expect(kinds([app("Postulado", 9, { recordarDesde: TODAY })])).toEqual(["reply"]);
  });

  it("asks how an interview went the day after it, and about the answer a week later", () => {
    const iv = (fecha: string, feedback = "") => ({ id: "i1", fecha, feedback });
    expect(kinds([app("Entrevista", 10, { entrevistas: [iv(TODAY)] })])).toEqual([]);
    expect(kinds([app("Entrevista", 10, { entrevistas: [iv(ago(1))] })])).toEqual(["interview"]);
    expect(kinds([app("Entrevista", 10, { entrevistas: [iv(ago(1), "Bien")] })])).toEqual([]);
    expect(kinds([app("Entrevista", 10, { entrevistas: [iv(ago(7), "Bien")] })])).toEqual(["afterInterview"]);
    expect(kinds([app("Entrevista", 7)])).toEqual(["afterInterview"]);
    expect(kinds([app("Entrevista", 6)])).toEqual([]);
  });

  it("names the interview it asks about", () => {
    const [r] = computeReminders([app("Entrevista", 10, { entrevistas: [{ id: "i9", fecha: ago(2) }] })], TODAY);
    expect(r).toMatchObject({ kind: "interview", interviewId: "i9", days: 2 });
  });

  it("puts interviews and offers first, then the longest waiting", () => {
    const apps = [app("Postulado", 8), app("Postulado", 10), app("Oferta", 3), app("Entrevista", 9, { entrevistas: [{ id: "i1", fecha: ago(1) }] })];
    expect(computeReminders(apps, TODAY).map((r) => r.appId)).toEqual(["Entrevista-9", "Oferta-3", "Postulado-10", "Postulado-8"]);
  });

  it("carries what the view needs to ask in plain words", () => {
    expect(computeReminders([app("Postulado", 8)], TODAY)[0]).toMatchObject({
      appId: "Postulado-8",
      empresa: "Globant",
      puesto: "Frontend Dev",
      estado: "Postulado",
      days: 8,
    });
  });

  it("shows three at a time", () => {
    expect(VISIBLE_REMINDERS).toBe(3);
  });
});
