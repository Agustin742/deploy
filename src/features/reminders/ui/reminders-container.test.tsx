// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { recordReminderAnswer } from "@/features/activity/infrastructure/actions";
import { newApp } from "@/features/applications/domain/applications";
import { requestHelp } from "@/features/follow-up/infrastructure/help-actions";
import { blank } from "@/features/state/domain/state";
import type { Application } from "@/features/state/domain/types";
import { resetAppStore } from "@/features/state/store/testing";
import { appStore } from "@/features/state/store/use-app-store";
import { copyToClipboard } from "@/shared/lib/clipboard";
import { addDays, todayIso } from "@/shared/lib/dates";
import { RemindersContainer } from "./reminders-container";

vi.mock("@/shared/lib/clipboard", () => ({ copyToClipboard: vi.fn(async () => true) }));

const TODAY = todayIso();
const app = (id: string, estado: string, days: number, patch: Partial<Application> = {}) =>
  newApp({ id, empresa: `Empresa ${id}`, puesto: "Frontend Dev", estado, estadoDesde: addDays(TODAY, -days), ...patch }, addDays(TODAY, -60));
const seed = (apps: Application[]) => resetAppStore({ ...blank(), apps });
const appById = (id: string) => appStore.getState().state.apps.find((a) => a.id === id)!;
const card = () => screen.getByRole("region", { name: /Pendientes/ });
/** Renders the card and opens it, as a member does with "Responder". */
const renderOpen = () => {
  render(<RemindersContainer />);
  fireEvent.click(within(card()).getByRole("button", { name: "Responder" }));
};

describe("RemindersContainer", () => {
  beforeEach(() => {
    resetAppStore();
    vi.mocked(recordReminderAnswer).mockClear();
    vi.mocked(copyToClipboard).mockClear();
    vi.mocked(requestHelp).mockClear();
  });
  afterEach(cleanup);

  it("starts closed: the count and the most urgent question, with a button to answer", () => {
    seed([app("a", "Postulado", 8), app("b", "Oferta", 3)]);
    render(<RemindersContainer />);
    const toggle = within(card()).getByRole("button", { name: "Responder" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(within(card()).getByText("2 pendientes")).toBeTruthy();
    expect(within(card()).getByText("¿Qué decidiste con la oferta de Empresa b?")).toBeTruthy();
    expect(within(card()).queryAllByRole("heading", { level: 5 })).toHaveLength(0);
    expect(within(card()).queryByRole("button", { name: "¡La acepté!" })).toBeNull();
    fireEvent.click(toggle);
    expect(within(card()).getByRole("button", { name: "Cerrar" }).getAttribute("aria-expanded")).toBe("true");
    expect(within(card()).getAllByRole("heading", { level: 5 })).toHaveLength(2);
  });

  it("asks up to three questions and folds the rest behind 'Ver todas'", () => {
    seed([app("a", "Postulado", 8), app("b", "Postulado", 9), app("c", "Postulado", 10), app("d", "Postulado", 11)]);
    renderOpen();
    expect(within(card()).getAllByRole("heading", { level: 5 })).toHaveLength(3);
    expect(within(card()).getByText("¿Te respondieron de Empresa d?")).toBeTruthy();
    expect(within(card()).getByText("Frontend Dev · Te postulaste hace 11 días")).toBeTruthy();
    fireEvent.click(within(card()).getByRole("button", { name: "Ver todas (4)" }));
    expect(within(card()).getAllByRole("heading", { level: 5 })).toHaveLength(4);
  });

  it("a status answer updates the application, records the answer and says so in place", () => {
    seed([app("a", "Postulado", 8)]);
    renderOpen();
    fireEvent.click(within(card()).getByRole("button", { name: "Me contactaron" }));
    expect(appById("a")).toMatchObject({ estado: "En revisión", estadoDesde: TODAY });
    expect(recordReminderAnswer).toHaveBeenCalledTimes(1);
    expect(within(card()).getByText("Listo, Empresa a pasó a En revisión.")).toBeTruthy();
  });

  it("answers once when the same answer is tapped twice quickly", () => {
    seed([app("a", "Postulado", 8)]);
    renderOpen();
    const button = within(card()).getByRole("button", { name: "Me contactaron" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(recordReminderAnswer).toHaveBeenCalledTimes(1);
    expect(within(card()).getAllByText("Listo, Empresa a pasó a En revisión.")).toHaveLength(1);
  });

  it("a follow-up nudge hands back a ready message to copy", () => {
    seed([app("a", "Postulado", 15, { reclutador: "Laura" })]);
    renderOpen();
    fireEvent.click(within(card()).getByRole("button", { name: "Escribirles" }));
    const message = within(card()).getByText(/Hola Laura/);
    expect(message.textContent).toContain("Frontend Dev en Empresa a");
    fireEvent.click(within(card()).getByRole("button", { name: "Copiar mensaje" }));
    expect(copyToClipboard).toHaveBeenCalledWith(message.textContent);
    expect(appById("a").recordarDesde).toBe(addDays(TODAY, 7));
  });

  it("a bad interview asks for a note and saves it in that interview", () => {
    seed([app("a", "Entrevista", 4, { entrevistas: [{ id: "i1", fecha: addDays(TODAY, -1) }] })]);
    renderOpen();
    expect(within(card()).getByText("¿Cómo te fue en la entrevista con Empresa a?")).toBeTruthy();
    fireEvent.click(within(card()).getByRole("button", { name: "No tan bien" }));
    fireEvent.change(within(card()).getByRole("textbox", { name: /Qué pasó/ }), { target: { value: "Me trabé con SQL" } });
    fireEvent.click(within(card()).getByRole("button", { name: "Guardar nota" }));
    expect(appById("a").entrevistas[0].feedback).toBe("Me trabé con SQL");
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByText("Estás al día con tus postulaciones.")).toBeTruthy();
  });

  it("'Necesito ayuda' with a technical test tells the mentor and says so in place", async () => {
    seed([app("a", "Prueba técnica", 5)]);
    renderOpen();
    fireEvent.click(within(card()).getByRole("button", { name: "Necesito ayuda" }));
    expect(requestHelp).toHaveBeenCalledWith("test", "Empresa a", "Frontend Dev", "");
    expect(recordReminderAnswer).toHaveBeenCalledTimes(1);
    expect(await within(card()).findByText(/Le avisamos a tu mentor/)).toBeTruthy();
    expect(appById("a").recordarDesde).toBe(addDays(TODAY, 2));
  });

  it("says so when the mentor could not be told", async () => {
    vi.mocked(requestHelp).mockResolvedValueOnce({ ok: false, error: "failed" });
    seed([app("a", "Oferta", 3)]);
    renderOpen();
    fireEvent.click(within(card()).getByRole("button", { name: "Ayudame a negociar" }));
    expect(requestHelp).toHaveBeenCalledWith("offer", "Empresa a", "Frontend Dev", "");
    expect(await within(card()).findByText(/No pudimos avisarle a tu mentor/)).toBeTruthy();
  });

  it("after a bad interview the note can go to the mentor as a request for help", async () => {
    seed([app("a", "Entrevista", 4, { entrevistas: [{ id: "i1", fecha: addDays(TODAY, -1) }] })]);
    renderOpen();
    fireEvent.click(within(card()).getByRole("button", { name: "No tan bien" }));
    fireEvent.change(within(card()).getByRole("textbox", { name: /Qué pasó/ }), { target: { value: "Me trabé con SQL" } });
    fireEvent.click(within(card()).getByRole("button", { name: "Guardar y pedir ayuda" }));
    expect(appById("a").entrevistas[0].feedback).toBe("Me trabé con SQL");
    expect(requestHelp).toHaveBeenCalledWith("interview", "Empresa a", "Frontend Dev", "Me trabé con SQL");
    expect(await within(card()).findByText(/Le avisamos a tu mentor/)).toBeTruthy();
  });

  it("saving a plain note after a bad interview does not ask for help", () => {
    seed([app("a", "Entrevista", 4, { entrevistas: [{ id: "i1", fecha: addDays(TODAY, -1) }] })]);
    renderOpen();
    fireEvent.click(within(card()).getByRole("button", { name: "No tan bien" }));
    fireEvent.change(within(card()).getByRole("textbox", { name: /Qué pasó/ }), { target: { value: "Me trabé con SQL" } });
    fireEvent.click(within(card()).getByRole("button", { name: "Guardar nota" }));
    expect(requestHelp).not.toHaveBeenCalled();
  });

  it("celebrates an accepted offer", () => {
    seed([app("a", "Oferta", 3)]);
    renderOpen();
    fireEvent.click(within(card()).getByRole("button", { name: "¡La acepté!" }));
    expect(within(card()).getByText(/Felicitaciones/)).toBeTruthy();
  });

  it("says the member is up to date when nothing is pending", () => {
    seed([app("a", "Postulado", 2)]);
    render(<RemindersContainer />);
    expect(screen.queryByRole("region", { name: /Pendientes/ })).toBeNull();
    expect(screen.getByText("Estás al día con tus postulaciones.")).toBeTruthy();
  });
});
