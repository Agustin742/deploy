// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { requestHelp } from "@/features/follow-up/infrastructure/help-actions";
import { JD_EXAMPLE } from "@/features/matching/domain/example";
import { blank } from "@/features/state/domain/state";
import type { AppState, Application, Profile } from "@/features/state/domain/types";
import { resetAppStore, sentCommands } from "@/features/state/store/testing";
import { appStore } from "@/features/state/store/use-app-store";
import { addDays, todayIso } from "@/shared/lib/dates";
import { newApp } from "../domain/applications";
import { recalcOne } from "../domain/edit";
import { applicationsUi } from "../store/applications-ui";
import { ApplicationsTab } from "./applications-tab";
import { NEVER } from "@/features/reminders/domain/answers";
import { pickOption, selectedLabel } from "@/shared/ui/select-testing";

const TODAY = todayIso();
const CV = "Ana Pérez\nFrontend developer con experiencia en React, TypeScript, HTML y CSS. Trabajo en equipo y git.";

function seed(apps: Application[], profile: Partial<Profile> = { cv: CV }) {
  let next: AppState = { ...blank(), apps, profile: { ...blank().profile, ...profile } };
  if (apps.some((a) => a.jd)) next = apps.reduce((acc, a) => recalcOne(acc, a.id, TODAY), next);
  resetAppStore(next);
}

const state = () => appStore.getState().state;
const DETAIL = { name: "Detalle de postulación" };
const detail = () => within(screen.getByRole("region", DETAIL));
const field = (name: string) => detail().getByLabelText(name) as HTMLInputElement;
const press = (name: string | RegExp) => fireEvent.click(detail().getByRole("button", { name }));
const type = (name: string, value: string) => fireEvent.change(field(name), { target: { value } });

const acme = () => newApp({ id: "a", empresa: "Acme", puesto: "Frontend", fecha: "2026-10-01", estado: "Postulado", jd: JD_EXAMPLE }, TODAY);
const beta = () => newApp({ id: "b", empresa: "Beta", puesto: "Backend", fecha: "2026-10-20", estado: "Entrevista" }, TODAY);

function renderTab() {
  const onNavigate = vi.fn();
  const onNotify = vi.fn();
  render(<ApplicationsTab onNavigate={onNavigate} onNotify={onNotify} />);
  return { onNavigate, onNotify };
}

describe("ApplicationsTab", () => {
  beforeEach(() => {
    resetAppStore();
    applicationsUi.setState(applicationsUi.getInitialState(), true);
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  describe("list", () => {
    it("shows the empty state when there are no applications", () => {
      seed([]);
      renderTab();
      expect(screen.getByText("No hay postulaciones")).toBeTruthy();
      expect(screen.getByText(/Cargá la primera/)).toBeTruthy();
    });

    it("lists the applications newest first with match, status and missing skills", () => {
      seed([acme(), beta()]);
      renderTab();
      const rows = screen.getAllByRole("row").slice(1);
      expect(rows).toHaveLength(2);
      expect(within(rows[0]).getByText("Beta")).toBeTruthy();
      expect(within(rows[1]).getByText("Acme")).toBeTruthy();
      expect(within(rows[1]).getByText(/^\d+%$/)).toBeTruthy();
      expect(selectedLabel(within(rows[0]).getByLabelText("Estado"))).toBe("Entrevista");
    });

    it("filters by status from the toolbar, with counts, and explains an empty result", () => {
      seed([acme(), beta()]);
      renderTab();
      const filter = screen.getByRole("combobox", { name: "Filtrar por estado" });
      fireEvent.click(filter);
      expect(screen.getByRole("option", { name: "Todos (2)" })).toBeTruthy();
      expect(screen.getByRole("option", { name: "Entrevista (1)" })).toBeTruthy();
      fireEvent.click(filter);
      pickOption(filter, "Entrevista");
      expect(screen.getAllByRole("row")).toHaveLength(2);
      pickOption(filter, "Oferta");
      expect(screen.getByText("Nada con ese filtro")).toBeTruthy();
    });

    it("shows only company and position, status, date, match and source (no skills columns)", () => {
      seed([acme()]);
      renderTab();
      const headers = screen.getAllByRole("columnheader").map((h) => h.textContent);
      expect(headers).toEqual(["Empresa y puesto", "Estado", "Fecha", "Match", "Fuente"]);
    });

    it("opens an application from the keyboard-reachable company button", () => {
      seed([acme()]);
      renderTab();
      fireEvent.click(screen.getByRole("button", { name: /Acme/ }));
      expect(screen.getByRole("region", DETAIL)).toBeTruthy();
    });

    it("searches by company", () => {
      seed([acme(), beta()]);
      renderTab();
      fireEvent.change(screen.getByLabelText("Buscar"), { target: { value: "acm" } });
      const rows = screen.getAllByRole("row").slice(1);
      expect(rows).toHaveLength(1);
      expect(within(rows[0]).getByText("Acme")).toBeTruthy();
    });

    it("sorts by match", () => {
      seed([beta(), acme()]);
      renderTab();
      pickOption(screen.getByLabelText("Ordenar"), "match");
      expect(within(screen.getAllByRole("row")[1]).getByText("Acme")).toBeTruthy();
    });

    it("changes the status from the row and saves it right away", async () => {
      seed([acme()]);
      renderTab();
      const row = screen.getAllByRole("row")[1];
      pickOption(within(row).getByLabelText("Estado"), "Oferta");
      expect(state().apps[0].estado).toBe("Oferta");
      await waitFor(() => expect(sentCommands()).toEqual([{ type: "app.setFields", id: "a", fields: { estado: "Oferta" } }]));
      expect(screen.queryByRole("region", DETAIL)).toBeNull();
    });

    it("navigates to the new-application view from the empty state", () => {
      seed([]);
      const { onNavigate } = renderTab();
      fireEvent.click(screen.getByRole("button", { name: "Cargar postulación" }));
      expect(onNavigate).toHaveBeenCalledWith("nueva");
    });
  });

  describe("detail screen", () => {
    const open = (over: Partial<Application> = {}, profile?: Partial<Profile>) => {
      seed([{ ...acme(), ...over }], profile);
      const handlers = renderTab();
      fireEvent.click(screen.getByText("Acme"));
      return handlers;
    };
    const app = () => state().apps[0];

    it("takes the place of the list, shows the match, and goes back", () => {
      open();
      expect(detail().getByRole("heading", { level: 2, name: "Acme" })).toBeTruthy();
      expect(detail().getByText("Match con tu CV")).toBeTruthy();
      expect(screen.queryByLabelText("Buscar")).toBeNull();
      press("Postulaciones");
      expect(screen.queryByRole("region", DETAIL)).toBeNull();
      expect(screen.getByLabelText("Buscar")).toBeTruthy();
    });

    it("opens a card with the focus in it, and gives the focus back with Listo or Escape", () => {
      open();
      press("Escribir: Notas");
      expect(document.activeElement?.textContent).toBe("Notas");
      press("Listo");
      expect(document.activeElement).toBe(detail().getByRole("button", { name: "Escribir: Notas" }));
      press("Escribir: Notas");
      fireEvent.keyDown(document, { key: "Escape" });
      expect(detail().getByRole("button", { name: "Escribir: Notas" })).toBeTruthy();
    });

    it("survives browsers where scrollIntoView returns a promise", () => {
      const scroll = vi.fn(() => Promise.resolve());
      Object.defineProperty(Element.prototype, "scrollIntoView", { value: scroll, configurable: true });
      try {
        open();
        press("Escribir: Notas");
        press("Listo");
        expect(scroll).toHaveBeenCalled();
        press("Escribir: Notas");
        expect(field("¿Qué sigue?")).toBeTruthy();
      } finally {
        Reflect.deleteProperty(Element.prototype, "scrollIntoView");
      }
    });

    it("edits every simple field", () => {
      open();
      press("Agregar: Contacto");
      type("¿Quién lleva la búsqueda?", "Julieta");
      type("¿Cómo le escribís?", "j@example.com");
      type("¿Qué te respondieron?", "Me escribieron");
      press("Listo");
      press("Escribir: Notas");
      type("¿Qué sigue?", "Llamar el lunes");
      type("Algo más para recordar", "Equipo chico");
      press("Listo");
      expect(detail().getByText("Llamar el lunes")).toBeTruthy();
      press("Editar: Oferta y empresa");
      type("Empresa", "Acme SA");
      type("Puesto", "Backend");
      type("Fecha de postulación", "2026-10-02");
      type("Industria", "Fintech");
      type("Tamaño", "40");
      type("Misión y valores", "v");
      type("Cultura", "c");
      type("Gente conocida y novedades", "n");
      press("Remoto");
      expect(app()).toMatchObject({
        empresa: "Acme SA", puesto: "Backend", fecha: "2026-10-02", reclutador: "Julieta", contacto: "j@example.com",
        respuesta: "Me escribieron", proximos: "Llamar el lunes", comentarios: "Equipo chico",
        ficha: { industria: "Fintech", tamano: "40", modalidad: "Remoto", valores: "v", cultura: "c", notas: "n" },
      });
      expect(detail().getByRole("heading", { level: 2, name: "Acme SA" })).toBeTruthy();
    });

    it("keeps a saved custom work mode editable", () => {
      open({ ficha: { ...acme().ficha, modalidad: "Remoto, 2 viajes al año" } });
      press("Editar: Oferta y empresa");
      expect(field("Modalidad Otra").value).toBe("Remoto, 2 viajes al año");
    });

    it("detects the source from a pasted link and links to the offer", () => {
      open();
      press("Editar: Oferta y empresa");
      type("Link de la oferta", "https://www.linkedin.com/jobs/view/9");
      expect(app().fuente).toBe("LinkedIn");
      expect(detail().getByRole("link", { name: "Ver la oferta" })).toBeTruthy();
    });

    it("changes the status from the path and from the endings", () => {
      const { onNotify } = open();
      press("Oferta");
      expect(app()).toMatchObject({ estado: "Oferta", estadoDesde: TODAY });
      expect(detail().getByRole("button", { name: "Oferta" }).getAttribute("aria-current")).toBe("step");
      press("Me rechazaron");
      expect(app().estado).toBe("Rechazado");
      expect(onNotify).toHaveBeenLastCalledWith('Pasó a "Rechazado"', expect.objectContaining({ label: "Deshacer" }));
    });

    describe("what to do now", () => {
      it("calculates the match from a pasted description, then asks whether they applied", () => {
        open({ estado: "Por postular", jd: "" });
        type("Descripción del puesto", JD_EXAMPLE);
        press("Ver mi match");
        expect(app().match?.pct).toBeGreaterThan(0);
        press("Sí, me postulé");
        expect(app().estado).toBe("Postulado");
      });

      it("opens the match card when there is no CV to compare with", () => {
        const { onNavigate } = open({ estado: "Por postular", jd: "" }, { cv: "" });
        type("Descripción del puesto", JD_EXAMPLE);
        press("Ver mi match");
        expect(detail().getByText("Falta tu CV")).toBeTruthy();
        fireEvent.click(detail().getByText("Cargalo acá"));
        expect(onNavigate).toHaveBeenCalledWith("cv");
      });

      it("waits a week after 'Nada todavía'", () => {
        const { onNotify } = open();
        press("Nada todavía");
        expect(app()).toMatchObject({ estado: "Postulado", recordarDesde: addDays(TODAY, 7) });
        expect(onNotify).toHaveBeenCalledWith("Dale. Te volvemos a preguntar en 7 días.");
      });

      it("saves the interview date, moves to Entrevista and prepares one question at a time", () => {
        open({ estado: "En revisión" });
        const date = addDays(TODAY, 3);
        type("Día de la entrevista", date);
        press("Guardar fecha");
        expect(app().estado).toBe("Entrevista");
        expect(app().entrevistas).toMatchObject([{ fecha: date }]);
        type("¿Quién te entrevista?", "Martín");
        press("Guardar y seguir");
        expect(app().pre?.quien).toEqual({ ok: true, txt: "Martín" });
        expect(field("¿Cómo va a ser?").value).toBe("");
        expect(detail().getByText("1 de 8 cosas averiguadas")).toBeTruthy();
      });

      it("tells the mentor about a test only when it really did", async () => {
        const { onNotify } = open({ estado: "Prueba técnica" });
        vi.mocked(requestHelp).mockResolvedValueOnce({ ok: true });
        press("Necesito ayuda");
        await waitFor(() => expect(onNotify).toHaveBeenLastCalledWith("Listo, le avisamos a tu acompañante."));
        expect(requestHelp).toHaveBeenCalledWith("test", "Acme", "Frontend", "");
        vi.mocked(requestHelp).mockResolvedValueOnce({ ok: false, error: "failed" });
        press("Necesito ayuda");
        await waitFor(() => expect(onNotify).toHaveBeenLastCalledWith(expect.stringMatching(/^No pudimos avisarle/)));
      });

      it("closes the question after accepting an offer", () => {
        open({ estado: "Oferta" });
        press("La acepté");
        expect(app().recordarDesde).toBe(NEVER);
        expect(detail().getByText("Ya tomaste tu decisión")).toBeTruthy();
      });

      it("adds what was learned to the notes, without losing them", () => {
        open({ estado: "Rechazado", comentarios: "Equipo chico" });
        type("Lo que aprendí", "Practicar SQL");
        press("Guardar");
        expect(app().comentarios).toBe("Equipo chico\nPracticar SQL");
      });
    });

    it("moves to the next open question, and clearing an answer reopens it", () => {
      open({ pre: { formato: { ok: true, txt: "Meet" } } });
      press("Completar: Preparación");
      type("¿Quién te entrevista?", "Martín");
      press("Guardar y seguir");
      expect(document.activeElement).toBe(field("¿Cuántas etapas tiene el proceso?"));
      press(/¿Quién te entrevista\?/);
      type("¿Quién te entrevista?", "");
      expect(app().pre?.quien).toEqual({ ok: false, txt: "" });
    });

    it("adds, fills and removes interviews, going back to the list", () => {
      open();
      press("Agregar: Entrevistas");
      press("Agregar entrevista");
      press("Técnica");
      type("¿Qué te preguntaron?", "SQL");
      expect(app().entrevistas).toMatchObject([{ fecha: TODAY, etapa: "Técnica", preguntas: "SQL" }]);
      press("Listo");
      press(/Técnica.*Con notas/);
      press("Eliminar entrevista");
      expect(app().entrevistas).toHaveLength(0);
      expect(detail().getByText("Cuando tengas una, anotá cómo te fue.")).toBeTruthy();
    });

    it("recalculates the match after the description changes, and clears it when emptied", async () => {
      open();
      press("Editar: Oferta y empresa");
      type("Descripción del puesto", "");
      await waitFor(() => expect(app().match).toBeNull());
      type("Descripción del puesto", JD_EXAMPLE);
      await waitFor(() => expect(app().match?.pct).toBeGreaterThan(0));
    });

    it("recalculates on demand and confirms with a toast", () => {
      const { onNotify } = open();
      press("Ver detalle: Match con tu CV");
      press("Recalcular");
      expect(onNotify).toHaveBeenCalledWith("Match actualizado");
    });

    it("asks for confirmation before deleting, and can cancel", () => {
      const { onNotify } = open();
      press("Editar: Oferta y empresa");
      press("Eliminar postulación");
      press("Cancelar");
      expect(state().apps).toHaveLength(1);
      press("Eliminar postulación");
      press("Sí, eliminar");
      expect(state().apps).toHaveLength(0);
      expect(screen.queryByRole("region", DETAIL)).toBeNull();
      expect(onNotify).toHaveBeenCalledWith("Postulación eliminada");
    });

    it("warns what is shared before copying the prompt, then copies it", async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
      const { onNotify } = open();
      press("Ver detalle: Match con tu CV");
      press("Copiar texto para la IA");
      expect(detail().getByText("Antes de compartir con una IA")).toBeTruthy();
      expect(detail().getByText(/Tu nombre no se incluye/)).toBeTruthy();
      press("Entiendo, copiar");
      await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
      expect(writeText.mock.calls[0][0]).toContain("Prompt de Job Matching");
      expect(onNotify).toHaveBeenCalledWith("Prompt copiado. Pegalo solo en la IA que elijas.");
    });

    it("explains what is missing instead of asking when there is no description", () => {
      const { onNotify } = open({ jd: "" }, { cv: "" });
      press("Comparar: Match con tu CV");
      press("Copiar texto para la IA");
      expect(onNotify).toHaveBeenCalledWith("Pegá primero la descripción del puesto");
      expect(detail().queryByText("Antes de compartir con una IA")).toBeNull();
    });

    it("shows a stored report rendered, with the verification fields while the AI module is on", () => {
      seed([{ ...acme(), report: "### Resumen\n- **Fuerte** en React\n\nTexto *final*" }]);
      appStore.getState().update((s) => ({ ...s, mods: { ...s.mods, ia: true } }), { immediate: true });
      renderTab();
      fireEvent.click(screen.getByText("Acme"));
      press("Ver detalle: Match con tu CV");
      expect(detail().getByRole("heading", { level: 3, name: "Resumen" })).toBeTruthy();
      expect(detail().getByText("Fuerte").tagName).toBe("B");
      expect(detail().getByRole("button", { name: "Copiar informe" })).toBeTruthy();
      fireEvent.click(detail().getByLabelText(/Revisé el informe contra mi CV/));
      type("Qué corregí o descarté", "Nada");
      expect(app()).toMatchObject({ revisado: true, hallazgos: "Nada" });
    });
  });
});
