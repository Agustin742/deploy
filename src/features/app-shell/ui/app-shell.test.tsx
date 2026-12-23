// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { newApp } from "@/features/applications/domain/applications";
import { blank } from "@/features/state/domain/state";
import type { AppState } from "@/features/state/domain/types";
import { resetAppStore, sentCommands } from "@/features/state/store/testing";
import { appStore } from "@/features/state/store/use-app-store";
import { loadMyState } from "@/features/sync/infrastructure/actions";
import { mondayOf, todayIso } from "@/shared/lib/dates";
import { shellUi } from "../store/ui-store";
import { AppShell } from "./app-shell";
import { pickOption } from "@/shared/ui/select-testing";
import { loadMyTasks } from "@/features/member-tasks/infrastructure/member-task-actions";
import { loadMyCoachAreas } from "@/features/plan/infrastructure/coach-variable-actions";

const stored = (patch: Partial<AppState>) => resetAppStore(patch);

const state = () => appStore.getState().state;
const sideNav = () => within(screen.getByRole("navigation", { name: "Secciones" }));

/** Navigation entry by name: a section of the side navigation, opening its group when it is closed. */
const tab = (name: string | RegExp) => {
  const nav = sideNav();
  const found = nav.queryByRole("button", { name });
  if (found) return found;
  for (const header of nav.queryAllByRole("button", { expanded: false })) {
    fireEvent.click(header);
    const inside = nav.queryByRole("button", { name });
    if (inside) return inside;
  }
  throw new Error(`No section named ${String(name)}`);
};

const openAccount = () => {
  if (!screen.queryByRole("menu", { name: "Cuenta" })) {
    fireEvent.click(screen.getByRole("button", { name: "Cuenta" }));
  }
};

const newApplication = () => screen.getByRole("button", { name: "Cargar postulación" });

describe("AppShell", () => {
  beforeEach(() => {
    resetAppStore();
    shellUi.setState(shellUi.getInitialState(), true);
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    window.history.replaceState(null, "", "/app");
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  describe("shell", () => {
    it("shows the admin panel link only to owners and admins", () => {
      const { unmount } = render(<AppShell />);
      openAccount();
      expect(screen.queryByRole("menuitem", { name: "Panel de administración" })).toBeNull();
      unmount();
      render(<AppShell canAdmin />);
      openAccount();
      expect(screen.getByRole("menuitem", { name: "Panel de administración" }).getAttribute("href")).toBe("/app/admin");
    });

    it("groups the sections in collapsible groups, only the current one open, with Inicio active by default", () => {
      render(<AppShell />);
      const nav = sideNav();
      expect(nav.getAllByRole("button").map((b) => b.textContent)).toEqual(["Inicio", "Mi búsqueda", "Mi desarrollo", "Eventos", "Comunidad", "Mi acompañante"]);
      expect(nav.getByRole("button", { name: "Inicio" }).getAttribute("aria-current")).toBe("page");
      expect(screen.queryByRole("button", { name: "Más secciones" })).toBeNull();
      expect(screen.getByRole("heading", { level: 2, name: "Resumen" })).toBeTruthy();
      expect(screen.getByText(/no garantiza empleo ni resultados/)).toBeTruthy();

      const items = (group: string) => within(nav.getByRole("group", { name: group })).getAllByRole("button").map((b) => b.textContent);
      fireEvent.click(nav.getByRole("button", { name: "Mi búsqueda" }));
      expect(items("Mi búsqueda")).toEqual(["Postulaciones", "Análisis", "Búsqueda diaria"]);
      fireEvent.click(nav.getByRole("button", { name: "Mi desarrollo" }));
      expect(nav.queryByRole("group", { name: "Mi búsqueda" })).toBeNull();
      expect(items("Mi desarrollo")).toEqual(["Plan", "Mi CV", "Red", "Visibilidad"]);
      fireEvent.click(nav.getByRole("button", { name: "Mi acompañante" }));
      expect(items("Mi acompañante")).toEqual(["Tareas", "Agenda"]);
    });

    it("opens the group of the current section", () => {
      window.history.replaceState(null, "", "/app?tab=red");
      render(<AppShell />);
      const nav = sideNav();
      expect(nav.getByRole("button", { name: "Mi desarrollo" }).getAttribute("aria-expanded")).toBe("true");
      expect(nav.getByRole("button", { name: "Red" }).getAttribute("aria-current")).toBe("page");
    });

    it("opens Eventos from the menu in one tap", async () => {
      render(<AppShell />);
      fireEvent.click(sideNav().getByRole("button", { name: "Eventos" }));
      expect(screen.getByRole("heading", { level: 2, name: "Eventos" })).toBeTruthy();
      expect(await screen.findByText("No hay eventos por ahora")).toBeTruthy();
    });

    it("opens the member's Agenda from Mi acompañante, with its own heading", async () => {
      render(<AppShell />);
      fireEvent.click(tab("Agenda"));
      expect(screen.getByRole("heading", { level: 2, name: "Agenda" })).toBeTruthy();
      expect(await screen.findByText("Tu mentor/a todavía no habilitó la agenda")).toBeTruthy();
    });

    it("opens Sugerencias from the account menu, since it is feedback for the Deploy team", () => {
      render(<AppShell />);
      openAccount();
      fireEvent.click(screen.getByRole("menuitem", { name: "Sugerencias" }));
      expect(screen.getByRole("heading", { level: 2, name: "Sugerencias" })).toBeTruthy();
    });

    it.each([false, true])("opens Mi plan from the account menu, for members and coaches (staff: %s)", async (canAdmin) => {
      render(<AppShell canAdmin={canAdmin} />);
      openAccount();
      fireEvent.click(screen.getByRole("menuitem", { name: "Mi plan" }));
      expect(screen.getByRole("heading", { level: 2, name: "Mi plan" })).toBeTruthy();
      expect(await screen.findByText("Tu acceso está activo")).toBeTruthy();
    });

    it("hides the member Agenda, Tareas and Sugerencias from owners and admins, who manage them in the admin panel", () => {
      window.history.replaceState(null, "", "/app?tab=agenda");
      render(<AppShell canAdmin />);
      const nav = sideNav();
      expect(nav.getAllByRole("button").map((b) => b.textContent)).toEqual(["Inicio", "Mi búsqueda", "Mi desarrollo", "Comunidad"]);
      expect(() => tab(/Tareas/)).toThrow();
      expect(screen.getByRole("heading", { level: 2, name: "Resumen" })).toBeTruthy();
      openAccount();
      expect(screen.queryByRole("menuitem", { name: "Sugerencias" })).toBeNull();
      expect(loadMyTasks).not.toHaveBeenCalled();
    });

    it("gives members a Tareas tab with the pending count, also before any application", async () => {
      vi.mocked(loadMyTasks).mockResolvedValue({
        ok: true,
        tasks: [
          {
            id: 1,
            title: "Actualizar el titular",
            description: "",
            wantsDeliverable: false,
            steps: [],
            deliverable: "",
            doneAt: null,
            createdAt: "2026-12-10T15:00:00.000Z",
            authorEmail: "carla@example.com",
          },
        ],
      });
      render(<AppShell />);
      const nav = sideNav();
      await waitFor(() => expect(nav.getByRole("button", { name: /^Mi acompañante/ }).textContent).toContain("1"));
      expect(screen.queryByRole("heading", { name: "Actualizar el titular" })).toBeNull();
      expect(tab(/^Tareas/).textContent).toContain("1");
      fireEvent.click(tab(/^Tareas/));
      expect(screen.getByRole("heading", { level: 2, name: "Tareas" })).toBeTruthy();
      expect(await screen.findByRole("heading", { name: "Actualizar el titular" })).toBeTruthy();
    });

    it("tells members with no tasks where they will appear", async () => {
      vi.mocked(loadMyTasks).mockResolvedValue({ ok: true, tasks: [] });
      render(<AppShell />);
      fireEvent.click(tab("Tareas"));
      expect(await screen.findByText(/Cuando tu acompañante te dé una tarea, aparece acá/)).toBeTruthy();
    });

    it("keeps the new-application view out of the navigation, behind a global action", () => {
      render(<AppShell />);
      const nav = screen.getByRole("navigation", { name: "Secciones" });
      expect(within(nav).queryByRole("button", { name: "Cargar postulación" })).toBeNull();
      fireEvent.click(newApplication());
      expect(screen.getByRole("heading", { level: 2, name: "Cargar postulación" })).toBeTruthy();
    });

    it("keeps theme and sign out in the account menu, which closes with Escape", () => {
      render(<AppShell />);
      const trigger = screen.getByRole("button", { name: "Cuenta" });
      expect(trigger.getAttribute("aria-expanded")).toBe("false");
      expect(screen.queryByRole("menuitem", { name: "Salir" })).toBeNull();
      fireEvent.click(trigger);
      expect(trigger.getAttribute("aria-expanded")).toBe("true");
      expect(screen.getByRole("menuitem", { name: "Salir" })).toBeTruthy();
      expect(screen.getByRole("menuitem", { name: /Modo/ })).toBeTruthy();
      fireEvent.keyDown(screen.getByRole("menu", { name: "Cuenta" }), { key: "Escape" });
      expect(trigger.getAttribute("aria-expanded")).toBe("false");
      expect(screen.queryByRole("menu")).toBeNull();
    });

    it("closes the account menu when the theme is toggled, on outside pointer and when the tab changes", () => {
      render(<AppShell />);
      const trigger = screen.getByRole("button", { name: "Cuenta" });
      openAccount();
      fireEvent.click(screen.getByRole("menuitem", { name: /Modo/ }));
      expect(trigger.getAttribute("aria-expanded")).toBe("false");

      fireEvent.click(trigger);
      fireEvent.pointerDown(document.body);
      expect(trigger.getAttribute("aria-expanded")).toBe("false");

      fireEvent.click(trigger);
      expect(trigger.getAttribute("aria-expanded")).toBe("true");
      fireEvent.click(tab("Plan"));
      expect(screen.getByRole("button", { name: "Cuenta" }).getAttribute("aria-expanded")).toBe("false");
    });

    it("moves focus through the menu items with the arrow keys", () => {
      render(<AppShell />);
      openAccount();
      const items = screen.getAllByRole("menuitem");
      expect(document.activeElement).toBe(items[0]);
      fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowDown" });
      expect(document.activeElement).toBe(items[1]);
      fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowUp" });
      expect(document.activeElement).toBe(items[0]);
    });

    it("shows the person from the saved state in the account menu", () => {
      stored({
        profile: { ...blank().profile, name: "Ana Pérez", headline: "Frontend", nameAuto: false },
        apps: [newApp({ empresa: "Acme" }, todayIso()), newApp({ empresa: "Beta" }, todayIso())],
      });
      render(<AppShell />);
      openAccount();
      expect(screen.getByText("Ana Pérez · Frontend")).toBeTruthy();
      expect(tab("Postulaciones")).toBeTruthy();
    });

    it("asks for the CV while there is no name", () => {
      render(<AppShell />);
      openAccount();
      expect(screen.getByText("Cargá tu CV para ver tu nombre")).toBeTruthy();
    });

    it("switches tabs, marking the active one and scrolling to the top", () => {
      render(<AppShell />);
      fireEvent.click(tab("Plan"));
      expect(screen.getByRole("heading", { level: 2, name: "Plan" })).toBeTruthy();
      expect(tab("Plan").getAttribute("aria-current")).toBe("page");
      expect(tab("Inicio").getAttribute("aria-current")).toBeNull();
      expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
      fireEvent.click(tab("Red"));
      expect(screen.getByRole("heading", { level: 2, name: "Red" })).toBeTruthy();
    });

    it("reflects the active tab in the URL without adding history entries", () => {
      const before = window.history.length;
      render(<AppShell />);
      fireEvent.click(tab("Postulaciones"));
      expect(window.location.search).toBe("?tab=postulaciones");
      expect(window.history.length).toBe(before);
    });

    it("restores the tab named by the URL, and falls back to Resumen for an unknown one", () => {
      window.history.replaceState(null, "", "/app?tab=red");
      const first = render(<AppShell />);
      expect(tab("Red").getAttribute("aria-current")).toBe("page");
      first.unmount();

      shellUi.setState(shellUi.getInitialState(), true);
      window.history.replaceState(null, "", "/app?tab=nope");
      render(<AppShell />);
      expect(tab("Inicio").getAttribute("aria-current")).toBe("page");
    });

    it("keeps the active tab while the shell is remounted", () => {
      const first = render(<AppShell />);
      fireEvent.click(tab("Red"));
      first.unmount();
      render(<AppShell />);
      expect(tab("Red").getAttribute("aria-current")).toBe("page");
    });

    it("renders a real panel for every tab", () => {
      render(<AppShell />);
      const headings: Record<string, string> = {
        Postulaciones: "Postulaciones",
        Análisis: "Análisis",
        "Mi CV": "Mi CV",
        "Búsqueda diaria": "Búsqueda diaria",
      };
      for (const [name, heading] of Object.entries(headings)) {
        fireEvent.click(tab(name));
        expect(screen.getByRole("heading", { level: 2, name: heading })).toBeTruthy();
        expect(screen.queryByText("Próximamente")).toBeNull();
      }
    });

    it("opens the new application in its detail screen after saving an offer, and closes it when changing tab", () => {
      render(<AppShell />);
      fireEvent.click(newApplication());
      fireEvent.change(screen.getByLabelText("Empresa"), { target: { value: "Acme" } });
      fireEvent.click(screen.getByRole("button", { name: "Guardar postulación" }));
      expect(screen.getByRole("region", { name: "Detalle de postulación" })).toBeTruthy();
      expect(screen.getByRole("status").textContent).toBe("Postulación guardada");
      fireEvent.click(tab("Plan"));
      expect(screen.queryByRole("region", { name: "Detalle de postulación" })).toBeNull();
    });

    it("undoes a status change from the toast, with the day the old status was set", () => {
      stored({ apps: [newApp({ empresa: "Acme", estado: "Postulado", estadoDesde: "2026-01-05", recordarDesde: "2026-01-20" }, "2026-01-05")] });
      render(<AppShell />);
      fireEvent.click(tab("Postulaciones"));
      fireEvent.click(screen.getByText("Acme"));
      fireEvent.click(screen.getByRole("button", { name: "Entrevista" }));
      expect(appStore.getState().state.apps[0].estado).toBe("Entrevista");
      fireEvent.click(screen.getByRole("button", { name: "Deshacer" }));
      expect(appStore.getState().state.apps[0]).toMatchObject({ estado: "Postulado", estadoDesde: "2026-01-05", recordarDesde: "2026-01-20" });
      expect(screen.queryByRole("button", { name: "Deshacer" })).toBeNull();
    });

    it("lets the summary shortcuts navigate", () => {
      render(<AppShell />);
      fireEvent.click(screen.getByRole("button", { name: "Cargar mi primera postulación" }));
      expect(screen.getByRole("heading", { level: 2, name: "Cargar postulación" })).toBeTruthy();
      fireEvent.click(tab("Inicio"));
      fireEvent.click(screen.getByRole("button", { name: "Cargar mi CV" }));
      expect(screen.getByRole("heading", { level: 2, name: "Mi CV" })).toBeTruthy();
    });
  });

  describe("Resumen", () => {
    it("asks the pending reminders first and counts them on the Resumen tab", () => {
      const eightDaysAgo = new Date();
      eightDaysAgo.setDate(eightDaysAgo.getDate() - 8);
      const since = `${eightDaysAgo.getFullYear()}-${String(eightDaysAgo.getMonth() + 1).padStart(2, "0")}-${String(eightDaysAgo.getDate()).padStart(2, "0")}`;
      stored({ apps: [newApp({ empresa: "Acme", estado: "Postulado", estadoDesde: since }, since)] });
      render(<AppShell />);
      expect(screen.getByRole("button", { name: /^Inicio\s*\(1 pendiente\)$/ })).toBeTruthy();
      const card = screen.getByRole("region", { name: /Pendientes/ });
      expect(within(card).getByText("¿Te respondieron de Acme?")).toBeTruthy();
      expect(card.compareDocumentPosition(screen.getByText("Tu mes")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it("shows the empty state, then the figures once there are applications", () => {
      const { unmount } = render(<AppShell />);
      expect(screen.getByText("Todavía no cargaste postulaciones")).toBeTruthy();
      unmount();

      stored({ apps: [newApp({ empresa: "Acme", fuente: "LinkedIn" }, todayIso())] });
      render(<AppShell />);
      expect(screen.getByText("Total de postulaciones")).toBeTruthy();
      expect(screen.getByText("Por fuente")).toBeTruthy();
      expect(screen.queryByText("Todavía no cargaste postulaciones")).toBeNull();
    });

    it("writes the monthly goal to the store from the hero KPI, and lets it be edited in place", () => {
      stored({ apps: [newApp({ empresa: "Acme", fuente: "LinkedIn" }, todayIso())] });
      render(<AppShell />);
      fireEvent.change(screen.getByLabelText("Meta del mes"), { target: { value: "20" } });
      expect(state().goal).toBe(20);
      expect(state().goalSet).toBe(true);
      fireEvent.blur(screen.getByLabelText("Meta del mes"));
      expect(screen.getByText(/de la meta/)).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "editar meta" }));
      expect((screen.getByLabelText("Meta del mes") as HTMLInputElement).value).toBe("20");
    });

    it("hides the data panels until there is an application", () => {
      render(<AppShell />);
      expect(screen.queryByText("Por estado")).toBeNull();
      expect(screen.queryByText("Lo que sigue")).toBeNull();
      expect(screen.getByRole("button", { name: "Cargar mi primera postulación" })).toBeTruthy();
    });

    it("offers a text link to the CV in the empty state and leaves out the removed panels", () => {
      stored({ apps: [newApp({ empresa: "Acme" }, todayIso())] });
      render(<AppShell />);
      expect(screen.queryByText("Esta semana")).toBeNull();
      expect(screen.queryByText("Conexiones en la red")).toBeNull();
      expect(screen.queryByText(/Coincidencia promedio/)).toBeNull();
      expect(screen.getByText("Lo que sigue")).toBeTruthy();
    });

    it("describes the monthly chart in text for assistive tech", () => {
      stored({ apps: [newApp({ empresa: "Acme", fecha: todayIso() }, todayIso())] });
      render(<AppShell />);
      expect(screen.getByRole("img", { name: /^Postulaciones por mes en \d{4}\. Enero: / })).toBeTruthy();
    });
  });

  describe("Plan", () => {
    const focus = (name: RegExp) => screen.getByRole("button", { name });

    it("selects focus areas for the week and shows their board", () => {
      render(<AppShell />);
      fireEvent.click(tab("Plan"));
      expect(screen.getByText("Todavía no elegiste un foco")).toBeTruthy();
      fireEvent.click(focus(/Networking estratégico/));
      const week = mondayOf(todayIso());
      expect(state().planVars[week]).toEqual(["networking"]);
      expect(focus(/Networking estratégico/).getAttribute("aria-pressed")).toBe("true");
      expect(screen.getByText("Registros de la red cargados")).toBeTruthy();
    });

    it("refuses a sixth focus area with a notice", () => {
      render(<AppShell />);
      fireEvent.click(tab("Plan"));
      for (const name of [
        /^Networking estratégico/,
        /^Investigación de empresas/,
        /^Investigación de puestos/,
        /^Investigación de plataformas/,
        /^Postulaciones \(directas/,
      ]) {
        fireEvent.click(focus(name));
      }
      fireEvent.click(focus(/^Entrevistas/));
      expect(state().planVars[mondayOf(todayIso())]).toHaveLength(5);
      expect(screen.getByRole("status").textContent).toBe(
        "Máximo 5 variables por semana. Sacá una para elegir otra.",
      );
    });

    it("moves between weeks and keeps the chosen week across tabs", () => {
      render(<AppShell />);
      fireEvent.click(tab("Plan"));
      fireEvent.click(screen.getByRole("button", { name: "Semana siguiente" }));
      expect(screen.getByText(/Los números se muestran|Todavía no elegiste un foco/)).toBeTruthy();
      const label = screen.getByText(/^Semana del /).textContent;
      fireEvent.click(tab("Red"));
      fireEvent.click(tab("Plan"));
      expect(screen.getByText(/^Semana del /).textContent).toBe(label);
    });

    it("adds a weekly objective for the planned week, with its deadline", () => {
      render(<AppShell />);
      fireEvent.click(tab("Plan"));
      fireEvent.click(screen.getByRole("button", { name: "+ Objetivo semanal" }));
      expect(state().objetivos).toHaveLength(1);
      expect(state().objetivos[0].periodo).toBe("Semanal");
      expect(state().objetivos[0].semana).toBe(mondayOf(todayIso()));
      expect(state().objetivos[0].plazo).not.toBe("");
      expect(screen.getByRole("article", { name: "Objetivo sin redactar" })).toBeTruthy();
      fireEvent.click(within(screen.getByRole("group", { name: "Método SMART" })).getByRole("button", { name: /^T · Plazo/ }));
      expect((screen.getByLabelText(/^¿Para cuándo\?/) as HTMLInputElement).value).toBe(state().objetivos[0].plazo);
    });

    it("lists only the objectives of the planned week", () => {
      render(<AppShell />);
      fireEvent.click(tab("Plan"));
      fireEvent.click(screen.getByRole("button", { name: "+ Objetivo semanal" }));
      fireEvent.click(screen.getByRole("button", { name: "Semana siguiente" }));
      expect(screen.getByText("Sin objetivos semanales")).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Semana anterior" }));
      expect(screen.getAllByRole("article")).toHaveLength(1);
    });

    it("writes an objective, its target, and moves it through the status steps", () => {
      render(<AppShell />);
      fireEvent.click(tab("Plan"));
      fireEvent.click(screen.getByRole("button", { name: "+ Objetivo semanal" }));
      fireEvent.change(screen.getByLabelText("¿Qué vas a hacer, concretamente?"), { target: { value: "Postular a 5 ofertas" } });
      expect(state().objetivos[0]).toMatchObject({ objetivo: "Postular a 5 ofertas" });
      const status = within(screen.getByRole("group", { name: "Estado" }));
      fireEvent.click(status.getByRole("button", { name: "En curso" }));
      expect(state().objetivos[0].estado).toBe("En curso");
      fireEvent.click(status.getByRole("button", { name: "Hecho" }));
      expect(state().objetivos[0].estado).toBe("Hecho");
      expect(state().objetivos[0].doneAt).toBe(todayIso());
      expect(screen.getByText("1 de 1")).toBeTruthy();
    });

    it("offers the companion's own variables as areas of an objective", async () => {
      vi.mocked(loadMyCoachAreas).mockResolvedValueOnce({ ok: true, areas: [{ name: "Inglés", example: "Practicar 20 minutos por día" }] });
      render(<AppShell />);
      fireEvent.click(tab("Plan"));
      fireEvent.click(screen.getByRole("button", { name: "+ Objetivo semanal" }));
      await waitFor(() => expect(loadMyCoachAreas).toHaveBeenCalled());
      await act(async () => {});
      pickOption(screen.getByLabelText("Área"), "Inglés");
      expect(state().objetivos[0].variable).toBe("Inglés");
      expect((screen.getByLabelText("¿Qué vas a hacer, concretamente?") as HTMLTextAreaElement).placeholder).toBe(
        "Ej. Practicar 20 minutos por día",
      );
    });

    it("guides an objective one SMART clause at a time, lighting each letter", () => {
      render(<AppShell />);
      fireEvent.click(tab("Plan"));
      fireEvent.click(screen.getByRole("button", { name: "+ Objetivo semanal" }));
      const letters = within(screen.getByRole("group", { name: "Método SMART" }));
      const letter = (name: RegExp) => letters.getByRole("button", { name });
      // A new objective opens on S with no letter lit, T included.
      expect(letter(/^T · Plazo, falta/)).toBeTruthy();
      expect(letter(/^S · Específico, falta/).getAttribute("aria-current")).toBe("step");
      expect(screen.getByText("Paso 1 de 5: S · Específico")).toBeTruthy();
      fireEvent.change(screen.getByLabelText("¿Qué vas a hacer, concretamente?"), { target: { value: "Postular a 5 ofertas" } });
      expect(letter(/^S · Específico, completo/)).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Siguiente: M · Con sentido" }));
      expect(screen.getByLabelText("¿Por qué te importa? ¿Qué valor tuyo expresa?")).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Autonomía" }));
      expect(state().objetivos[0].valor).toBe("Autonomía");
      fireEvent.click(letter(/^R · Realista/));
      fireEvent.click(screen.getByRole("button", { name: "30 minutos por día" }));
      expect(state().objetivos[0].recursos).toBe("30 minutos por día");
      fireEvent.click(letter(/^T · Plazo/));
      pickOption(screen.getByLabelText("Prioridad"), "Alta");
      expect(state().objetivos[0]).toMatchObject({ objetivo: "Postular a 5 ofertas", prioridad: "Alta" });
    });

    it("shows how each area of the period is going", () => {
      render(<AppShell />);
      fireEvent.click(tab("Plan"));
      fireEvent.click(screen.getByRole("button", { name: "+ Objetivo semanal" }));
      pickOption(screen.getByLabelText("Área"), "Mejora continua");
      const list = within(screen.getByRole("list", { name: "Avance por área" }));
      expect(list.getByText("Mejora continua").closest("li")?.textContent).toContain("0 de 1 hecho (0%)");
    });

    it("keeps one objective open at a time; the others stay compact", async () => {
      render(<AppShell />);
      fireEvent.click(tab("Plan"));
      fireEvent.click(screen.getByRole("button", { name: "+ Objetivo semanal" }));
      fireEvent.change(screen.getByLabelText("¿Qué vas a hacer, concretamente?"), { target: { value: "Postular a 5 ofertas" } });
      fireEvent.click(screen.getByRole("button", { name: "+ Objetivo semanal" }));
      // The new one opens; the first one folds into a summary.
      expect(screen.getAllByRole("group", { name: "Método SMART" })).toHaveLength(1);
      const first = within(screen.getByRole("article", { name: "Postular a 5 ofertas" }));
      expect(first.getByText("2 de 5 partes escritas")).toBeTruthy();
      fireEvent.click(first.getByRole("button", { name: "Editar" }));
      const opened = screen.getByRole("article", { name: "Postular a 5 ofertas" });
      expect(within(opened).getByRole("group", { name: "Método SMART" })).toBeTruthy();
      // The opened card takes the keyboard focus, so it is where the person is.
      await waitFor(() => expect(document.activeElement).toBe(opened));
      expect(screen.getAllByRole("group", { name: "Método SMART" })).toHaveLength(1);
      fireEvent.click(screen.getByRole("button", { name: "Listo" }));
      expect(screen.queryByRole("group", { name: "Método SMART" })).toBeNull();
    });

    it("shows an example objective that fits the chosen area", () => {
      render(<AppShell />);
      fireEvent.click(tab("Plan"));
      fireEvent.click(screen.getByRole("button", { name: "+ Objetivo semanal" }));
      pickOption(screen.getByLabelText("Área"), "Networking estratégico");
      const what = screen.getByLabelText("¿Qué vas a hacer, concretamente?") as HTMLTextAreaElement;
      expect(what.placeholder).toBe("Ej. Escribirle a 3 personas que trabajan en empresas que me interesan");
    });

    it("adds a monthly objective from the Mes view and deletes it only after confirming", () => {
      render(<AppShell />);
      fireEvent.click(tab("Plan"));
      fireEvent.click(screen.getByRole("button", { name: "Mes" }));
      fireEvent.click(screen.getByRole("button", { name: "+ Objetivo mensual" }));
      expect(state().objetivos[0]).toMatchObject({ periodo: "Mensual", mes: todayIso().slice(0, 7) });
      fireEvent.click(screen.getByRole("button", { name: "Eliminar" }));
      expect(state().objetivos).toHaveLength(1);
      fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
      expect(state().objetivos).toHaveLength(1);
      fireEvent.click(screen.getByRole("button", { name: "Eliminar" }));
      fireEvent.click(screen.getByRole("button", { name: "Eliminar" }));
      expect(state().objetivos).toHaveLength(0);
      expect(screen.getByText("Sin objetivos mensuales")).toBeTruthy();
    });

    it("enabling a proposal adds its tab, and the direction block", () => {
      render(<AppShell />);
      fireEvent.click(tab("Plan"));
      expect(() => tab("Empleadores")).toThrow();
      fireEvent.click(tab("Plan"));
      fireEvent.click(screen.getByRole("checkbox", { name: /Lista de empleadores objetivo/ }));
      expect(state().mods.empleadores).toBe(true);
      expect(tab("Empleadores")).toBeTruthy();

      fireEvent.click(screen.getByRole("checkbox", { name: /Valores y objetivo laboral Propuesta/ }));
      fireEvent.change(screen.getByLabelText("Mi objetivo laboral"), { target: { value: "Ser dev" } });
      expect(state().base.objetivoLaboral).toBe("Ser dev");
    });

    it("stores a personal goal typed on the board", () => {
      render(<AppShell />);
      fireEvent.click(tab("Plan"));
      fireEvent.click(screen.getByRole("button", { name: /^Networking estratégico/ }));
      fireEvent.change(screen.getByLabelText("Meta de Registros de la red cargados"), {
        target: { value: "4" },
      });
      expect(state().metas["networking:a0"]).toBe("4");
    });

    it("jumps to the register of a variable from the board", () => {
      render(<AppShell />);
      fireEvent.click(tab("Plan"));
      fireEvent.click(screen.getByRole("button", { name: /^Networking estratégico/ }));
      fireEvent.click(screen.getByRole("button", { name: "Ir al registro →" }));
      expect(screen.getByRole("heading", { level: 2, name: "Red" })).toBeTruthy();
    });
  });

  describe("Red", () => {
    it("adds a record, edits it and updates the figures", () => {
      render(<AppShell />);
      fireEvent.click(tab("Red"));
      expect(screen.getByText("Sin registros todavía")).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "+ Nuevo registro" }));
      expect(state().red).toHaveLength(1);
      expect(state().red[0].fecha).toBe(todayIso());
      fireEvent.change(screen.getByLabelText("Número en la red (conexiones)"), { target: { value: "250" } });
      expect(state().red[0].conexiones).toBe("250");
      expect(screen.getByText("250 conexiones")).toBeTruthy();
      expect(screen.getAllByText("250").length).toBeGreaterThan(0);
    });

    it("shows the change against the previous record", () => {
      stored({
        red: [
          { id: "a", fecha: "2026-10-01", conexiones: "100", paginas: "", nota: "" },
          { id: "b", fecha: "2026-11-01", conexiones: "130", paginas: "", nota: "" },
        ],
      });
      render(<AppShell />);
      fireEvent.click(tab("Red"));
      expect(screen.getByText("+30")).toBeTruthy();
    });
  });

  describe("Visibilidad", () => {
    it("registers a post and counts it in the current week", () => {
      render(<AppShell />);
      fireEvent.click(tab("Visibilidad"));
      expect(screen.getByText("0 de 3")).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "+ Registrar" }));
      expect(state().posts).toHaveLength(1);
      expect(screen.getByText("1 de 3")).toBeTruthy();
      fireEvent.change(screen.getByLabelText("Tema"), { target: { value: "React 19" } });
      expect(state().posts[0].tema).toBe("React 19");
    });

    it("shows the LinkedIn metrics block only while its proposal is enabled", () => {
      render(<AppShell />);
      fireEvent.click(tab("Visibilidad"));
      expect(screen.queryByText("Indicadores de visibilidad")).toBeNull();
      act(() => appStore.getState().update((s) => ({ ...s, mods: { ...s.mods, visibilidad: true } })));
      fireEvent.click(screen.getByRole("button", { name: "+ Nueva medición" }));
      expect(state().metricas).toHaveLength(1);
    });
  });

  describe("Empleadores y Experimentos", () => {
    it("adds an employer once the module is on", () => {
      stored({ mods: { ...blank().mods, empleadores: true, experimentos: true } });
      render(<AppShell />);
      fireEvent.click(tab("Empleadores"));
      fireEvent.click(screen.getByRole("button", { name: "+ Agregar empresa" }));
      fireEvent.change(screen.getByLabelText("Empresa"), { target: { value: "Acme" } });
      expect(state().empleadores[0].empresa).toBe("Acme");
      expect(screen.getByText("Acme")).toBeTruthy();
    });

    it("adds an experiment and records its decision", () => {
      stored({ mods: { ...blank().mods, experimentos: true } });
      render(<AppShell />);
      fireEvent.click(tab("Experimentos"));
      fireEvent.click(screen.getByRole("button", { name: "+ Nuevo experimento" }));
      pickOption(screen.getByLabelText("Decisión"), "Seguir");
      expect(state().experimentos[0].decision).toBe("Seguir");
    });

    it("falls back to Resumen when the active tab disappears", () => {
      stored({ mods: { ...blank().mods, empleadores: true } });
      render(<AppShell />);
      fireEvent.click(tab("Empleadores"));
      act(() => appStore.getState().update((s) => ({ ...s, mods: { ...s.mods, empleadores: false } })));
      expect(screen.getByRole("heading", { level: 2, name: "Resumen" })).toBeTruthy();
    });
  });

  describe("sync with the server", () => {
    const notLoaded = () => appStore.setState(appStore.getInitialState(), true);

    it("loads the state from the server on mount, showing a loading skeleton meanwhile", async () => {
      notLoaded();
      vi.mocked(loadMyState).mockResolvedValueOnce({
        ok: true,
        state: { ...blank(), profile: { ...blank().profile, name: "Ana Pérez", headline: "Frontend", nameAuto: false } },
      });
      render(<AppShell />);
      expect(screen.getByRole("status", { name: "Cargando" })).toBeTruthy();
      expect(await screen.findByRole("heading", { level: 2, name: "Resumen" })).toBeTruthy();
      openAccount();
      expect(screen.getByText("Ana Pérez · Frontend")).toBeTruthy();
      expect(loadMyState).toHaveBeenCalledTimes(1);
    });

    it("explains a failed load and retries on request", async () => {
      notLoaded();
      vi.mocked(loadMyState).mockResolvedValueOnce({ ok: false, error: "failed" });
      render(<AppShell />);
      expect(await screen.findByText("No pudimos cargar tus datos.")).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
      expect(await screen.findByRole("heading", { level: 2, name: "Resumen" })).toBeTruthy();
      expect(loadMyState).toHaveBeenCalledTimes(2);
    });

    it("goes to the sign-in page when the session is gone", async () => {
      notLoaded();
      const assign = vi.fn();
      vi.stubGlobal("location", { ...window.location, assign });
      vi.mocked(loadMyState).mockResolvedValueOnce({ ok: false, error: "unauthorized" });
      render(<AppShell />);
      await waitFor(() => expect(assign).toHaveBeenCalledWith("/ingresar"));
      vi.unstubAllGlobals();
    });

    it("sends edits to the server as commands and never writes the app state to localStorage", () => {
      const setItem = vi.spyOn(Storage.prototype, "setItem");
      render(<AppShell />);
      fireEvent.click(tab("Red"));
      fireEvent.click(screen.getByRole("button", { name: "+ Nuevo registro" }));
      expect(state().red).toHaveLength(1);
      expect(sentCommands().map((c) => c.type)).toEqual(["registry.add"]);
      expect(setItem.mock.calls.filter(([key]) => key.startsWith("radar-postulaciones"))).toEqual([]);
    });

    it("sends the edits still waiting when the page is hidden", () => {
      render(<AppShell />);
      fireEvent.click(tab("Inicio"));
      act(() => appStore.getState().update((s) => ({ ...s, goal: 7, goalSet: true })));
      expect(sentCommands()).toEqual([]);
      act(() => {
        window.dispatchEvent(new Event("pagehide"));
      });
      expect(sentCommands()).toEqual([{ type: "goal.set", goal: 7, goalSet: true }]);
    });
  });
});
