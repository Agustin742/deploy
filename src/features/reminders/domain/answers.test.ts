import { describe, expect, it } from "vitest";
import { newApp } from "@/features/applications/domain/applications";
import { blank } from "@/features/state/domain/state";
import type { AppState, Application } from "@/features/state/domain/types";
import { addDays } from "@/shared/lib/dates";
import { answerReminder, answersFor, NEVER } from "./answers";
import { computeReminders, type Reminder } from "./rules";

const TODAY = "2026-12-09";
const stateWith = (patch: Partial<Application>): AppState => ({
  ...blank(),
  apps: [newApp({ id: "a1", empresa: "Globant", puesto: "Frontend Dev", reclutador: "Laura", ...patch }, addDays(TODAY, -40))],
});
const reminderOf = (s: AppState): Reminder => computeReminders(s.apps, TODAY)[0];
const answer = (s: AppState, id: string) => answerReminder(s, reminderOf(s), id, TODAY);
const appOf = (s: AppState) => s.apps[0];

describe("answersFor", () => {
  it("offers one likely answer first for every kind", () => {
    for (const kind of ["apply", "reply", "nudge", "close", "review", "interview", "afterInterview", "test", "testResult", "offer"] as const) {
      const list = answersFor(kind);
      expect(list.length).toBeGreaterThanOrEqual(2);
      expect(list.filter((a) => a.primary)).toHaveLength(1);
      expect(list[0].primary).toBe(true);
    }
  });
});

describe("answerReminder", () => {
  const applied = () => stateWith({ estado: "Postulado", estadoDesde: addDays(TODAY, -8) });

  it("a status answer moves the application, stamps the day and clears any snooze", () => {
    const { state } = answer(applied(), "called");
    expect(appOf(state)).toMatchObject({ estado: "En revisión", estadoDesde: TODAY, recordarDesde: "" });
  });

  it("'Nada todavía' snoozes the question instead of asking again tomorrow", () => {
    const { state, giveBack } = answer(applied(), "nothing");
    expect(appOf(state)).toMatchObject({ estado: "Postulado", recordarDesde: addDays(TODAY, 7) });
    expect(giveBack).toBeUndefined();
  });

  it("a rejection gives back a message asking for feedback", () => {
    const { state, giveBack } = answer(applied(), "rejected");
    expect(appOf(state).estado).toBe("Rechazado");
    expect(giveBack).toMatchObject({ kind: "message" });
    expect(giveBack?.kind === "message" && giveBack.text).toContain("Frontend Dev");
  });

  it("a follow-up nudge gives back a ready message with the recruiter, role and company", () => {
    const s = stateWith({ estado: "Postulado", estadoDesde: addDays(TODAY, -15) });
    const { state, giveBack } = answer(s, "write");
    expect(giveBack?.kind).toBe("message");
    const text = giveBack?.kind === "message" ? giveBack.text : "";
    expect(text).toContain("Laura");
    expect(text).toContain("Frontend Dev");
    expect(text).toContain("Globant");
    expect(appOf(state).recordarDesde).toBe(addDays(TODAY, 7));
  });

  it("greets the company team when no recruiter was saved", () => {
    const s = stateWith({ estado: "Postulado", estadoDesde: addDays(TODAY, -15), reclutador: "" });
    const { giveBack } = answer(s, "write");
    expect(giveBack?.kind === "message" && giveBack.text).toContain("equipo de Globant");
  });

  it("writes a usable message when neither the company nor the recruiter was saved", () => {
    const s = stateWith({ estado: "Postulado", estadoDesde: addDays(TODAY, -15), empresa: "", reclutador: "" });
    const { giveBack } = answer(s, "write");
    const text = giveBack?.kind === "message" ? giveBack.text : "";
    expect(text.startsWith("Hola, ¿cómo estás? Hace unos días me postulé para Frontend Dev y quería")).toBe(true);
  });

  it("'Ya no me interesa' moves it to Rechazado and keeps it", () => {
    const s = stateWith({ estado: "Por postular", estadoDesde: addDays(TODAY, -4) });
    const { state } = answer(s, "dropped");
    expect(state.apps).toHaveLength(1);
    expect(appOf(state).estado).toBe("Rechazado");
  });

  it("a bad interview asks for a note for the mentor, saved in that interview", () => {
    const s = stateWith({ estado: "Entrevista", estadoDesde: addDays(TODAY, -5), entrevistas: [{ id: "i1", fecha: addDays(TODAY, -1) }] });
    const { state, giveBack } = answer(s, "bad");
    expect(giveBack).toEqual({ kind: "note", appId: "a1", interviewId: "i1" });
    expect(appOf(state).entrevistas[0].feedback).toBe("Me fue mal");
  });

  it("a good interview is written down so the question does not come back", () => {
    const s = stateWith({ estado: "Entrevista", estadoDesde: addDays(TODAY, -5), entrevistas: [{ id: "i1", fecha: addDays(TODAY, -1) }] });
    const { state } = answer(s, "good");
    expect(appOf(state).entrevistas[0].feedback).toBe("Me fue bien");
    expect(computeReminders(state.apps, TODAY)).toEqual([]);
  });

  it("an accepted offer is celebrated and never asked about again", () => {
    const s = stateWith({ estado: "Oferta", estadoDesde: addDays(TODAY, -3) });
    const { state, giveBack } = answer(s, "accepted");
    expect(giveBack).toEqual({ kind: "celebrate", empresa: "Globant" });
    expect(appOf(state).recordarDesde).toBe(NEVER);
    expect(computeReminders(state.apps, addDays(TODAY, 400))).toEqual([]);
  });

  it("asking for help with a technical test tells the mentor and asks again in two days", () => {
    const s = stateWith({ estado: "Prueba técnica", estadoDesde: addDays(TODAY, -5) });
    const { state, giveBack } = answer(s, "help");
    expect(giveBack).toEqual({ kind: "help", topic: "test" });
    expect(appOf(state)).toMatchObject({ estado: "Prueba técnica", recordarDesde: addDays(TODAY, 2) });
  });

  it("asking for help negotiating an offer tells the mentor and keeps the offer open", () => {
    const s = stateWith({ estado: "Oferta", estadoDesde: addDays(TODAY, -3) });
    const { state, giveBack } = answer(s, "negotiate");
    expect(giveBack).toEqual({ kind: "help", topic: "offer" });
    expect(appOf(state)).toMatchObject({ estado: "Oferta", recordarDesde: addDays(TODAY, 3) });
  });

  it("closing a silent application marks it Sin respuesta", () => {
    const s = stateWith({ estado: "Postulado", estadoDesde: addDays(TODAY, -22) });
    expect(appOf(answer(s, "noAnswer").state).estado).toBe("Sin respuesta");
  });

  it("ignores an answer that does not belong to the reminder", () => {
    const s = applied();
    expect(answerReminder(s, reminderOf(s), "accepted", TODAY).state).toBe(s);
  });
});
