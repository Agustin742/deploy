// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { newApp } from "@/features/applications/domain/applications";
import { blank } from "@/features/state/domain/state";
import { computeOverview } from "../domain/overview";
import { computeTeam } from "../domain/team";
import { computeUserDetail } from "../domain/user-detail";
import { AdminTabs, METRICS_PATH } from "./admin-tabs";
import { MemberDetailView } from "./member-detail-view";
import { metricsHref, MetricsOverviewView } from "./metrics-overview-view";

const NOW = new Date("2026-12-07T12:00:00");

afterEach(cleanup);

describe("AdminTabs", () => {
  it("links every tab and marks the current one", () => {
    render(<AdminTabs current={METRICS_PATH} owner />);
    const nav = screen.getByRole("navigation", { name: "Administración" });
    expect(within(nav).getByRole("link", { name: "Accesos" }).getAttribute("href")).toBe("/app/admin");
    expect(within(nav).getByRole("link", { name: "Métricas" }).getAttribute("aria-current")).toBe("page");
    expect(within(nav).getByRole("link", { name: "Agenda" }).getAttribute("href")).toBe("/app/admin/agenda");
    expect(within(nav).getByRole("link", { name: "Agenda" }).getAttribute("aria-current")).toBeNull();
    expect(within(nav).getByRole("link", { name: "Sugerencias" }).getAttribute("href")).toBe("/app/admin/sugerencias");
    expect(within(nav).getByRole("link", { name: "Tareas" }).getAttribute("href")).toBe("/app/admin/tareas");
    expect(within(nav).getByRole("link", { name: "Variables" }).getAttribute("href")).toBe("/app/admin/variables");
  });

  it("puts the day-to-day tabs first and the setup ones apart", () => {
    render(<AdminTabs current={METRICS_PATH} owner />);
    const nav = screen.getByRole("navigation", { name: "Administración" });
    const group = (name: string) => within(within(nav).getByRole("group", { name })).getAllByRole("link").map((l) => l.textContent);
    expect(group("Seguimiento")).toEqual(["Métricas", "Tareas", "Agenda"]);
    expect(group("Configuración")).toEqual(["Accesos", "Variables", "Sugerencias"]);
  });

  it("shows Sugerencias only to the owner", () => {
    render(<AdminTabs current={METRICS_PATH} />);
    const nav = screen.getByRole("navigation", { name: "Administración" });
    expect(within(nav).queryByRole("link", { name: "Sugerencias" })).toBeNull();
    expect(within(nav).getByRole("link", { name: "Agenda" })).toBeTruthy();
    expect(within(nav).getByRole("link", { name: "Tareas" })).toBeTruthy();
    expect(within(nav).getByRole("link", { name: "Variables" })).toBeTruthy();
  });
});

describe("MetricsOverviewView", () => {
  it("shows totals and one row per member linking to the detail", () => {
    const overview = computeOverview(
      {
        members: [
          { id: "u-1", name: "Ana", email: "ana@example.com", joinedAt: NOW, lastSessionAt: NOW, goal: 4 },
          { id: "u-2", name: "", email: "beto@example.com", joinedAt: NOW, lastSessionAt: null, goal: 0 },
        ],
        invitedPending: 2,
        apps: [{ userId: "u-1", fecha: "2026-12-02", fuente: "LinkedIn", estado: "Postulado" }],
        events: [{ userId: "u-1", type: "cv_upload", createdAt: NOW }],
      },
      NOW,
    );
    render(<MetricsOverviewView overview={overview} />);
    expect(screen.getByText(/2 invitados todavía no entraron/)).toBeTruthy();
    expect(screen.getByText("CVs subidos").nextSibling?.textContent).toBe("1");
    expect(screen.getByRole("img", { name: "En ritmo: 1, Necesita atención: 0, Inactivo: 1" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ana" }).getAttribute("href")).toBe("/app/admin/usuarios/u-1");
    // Without a name the email is the link text.
    expect(screen.getByRole("link", { name: "beto@example.com" })).toBeTruthy();
    expect(screen.getByText("No volvió después de registrarse")).toBeTruthy();
    const anaRow = screen.getByRole("row", { name: /Ana/ });
    expect(within(anaRow).getByText("En ritmo")).toBeTruthy();
    expect(within(anaRow).getByText("Hoy")).toBeTruthy();
    expect(anaRow.textContent).toContain("1 de 4");
    expect(anaRow.textContent).toContain("1 CV");
    expect(within(anaRow).getByRole("img", { name: "Postulaciones por etapa. Esperando respuesta: 1." })).toBeTruthy();
  });

  it("filters the roster by health and links back to everyone", () => {
    const overview = computeOverview(
      {
        members: [
          { id: "u-1", name: "Ana", email: "ana@example.com", joinedAt: NOW, lastSessionAt: NOW, goal: 0 },
          { id: "u-2", name: "Beto", email: "beto@example.com", joinedAt: NOW, lastSessionAt: null, goal: 0 },
        ],
        invitedPending: 0,
        apps: [],
        events: [],
      },
      NOW,
    );
    render(<MetricsOverviewView overview={overview} filter="inactivos" />);
    expect(screen.getByRole("link", { name: "Beto" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Ana" })).toBeNull();
    const filters = screen.getByRole("navigation", { name: "Filtrar postulantes" });
    expect(within(filters).getByRole("link", { name: "Inactivos 1" }).getAttribute("aria-current")).toBe("page");
    expect(within(filters).getByRole("link", { name: "Todos 2" }).getAttribute("href")).toBe("/app/admin/metricas");
  });

  it("shows the owner her team as filters, and who follows each member", () => {
    const input = {
      members: [
        { id: "u-1", name: "Ana", email: "ana@example.com", joinedAt: NOW, lastSessionAt: NOW, goal: 0, mentorEmail: "admin@example.com" },
        { id: "u-2", name: "Beto", email: "beto@example.com", joinedAt: NOW, lastSessionAt: NOW, goal: 0, mentorEmail: null },
      ],
      invitedPending: 0,
      apps: [],
      events: [{ userId: "u-admin", type: "login", createdAt: NOW }],
    };
    const overview = computeOverview(input, NOW);
    const team = computeTeam(
      [{ email: "admin@example.com", userId: "u-admin", name: "Admina", lastSessionAt: null }],
      overview.members,
      input.events,
      NOW,
    );
    render(<MetricsOverviewView overview={overview} filter="atencion" team={{ ...team, mentor: "todos" }} />);
    const nav = screen.getByRole("navigation", { name: "Filtrar por quién acompaña" });
    expect(within(nav).getByRole("link", { name: /Todo el programa/ }).getAttribute("aria-current")).toBe("page");
    expect(within(nav).getByRole("link", { name: /A tu cargo/ }).getAttribute("href")).toBe("/app/admin/metricas?ver=atencion&mentor=owner");
    const admin = within(nav).getByRole("link", { name: /Admina/ });
    expect(admin.getAttribute("href")).toBe("/app/admin/metricas?ver=atencion&mentor=admin%40example.com");
    expect(admin.textContent).toBe("AdminaTodos al día1");
    // The same choices, folded, for narrow screens.
    expect(within(screen.getByRole("navigation", { name: "Elegir a quién mirar" })).getAllByRole("link")).toHaveLength(3);
    expect(screen.queryByRole("region", { name: "Parte del programa elegida" })).toBeNull();
    // Health links keep the mentor filter.
    expect(screen.getByRole("link", { name: /Inactivos/ }).getAttribute("href")).toBe("/app/admin/metricas?ver=inactivos");
  });

  it("introduces the chosen admin with their own activity", () => {
    const overview = computeOverview({ members: [], invitedPending: 0, apps: [], events: [] }, NOW);
    const team = computeTeam(
      [{ email: "admin@example.com", userId: "u-admin", name: "Admina", lastSessionAt: NOW }],
      [],
      [{ userId: "u-admin", type: "login", createdAt: NOW }],
      NOW,
    );
    render(<MetricsOverviewView overview={overview} team={{ ...team, mentor: "admin@example.com" }} />);
    const strip = screen.getByRole("region", { name: "Parte del programa elegida" });
    expect(within(strip).getByRole("heading", { name: "Admina" })).toBeTruthy();
    expect(strip.textContent).toContain("admin@example.com · entró hoy · 1 ingreso en 30 días");
    const nav = screen.getByRole("navigation", { name: "Filtrar por quién acompaña" });
    expect(within(nav).getByRole("link", { name: /Admina/ }).getAttribute("aria-current")).toBe("page");
  });

  it("names each member's mentor only when the owner looks at everyone", () => {
    const overview = computeOverview(
      {
        members: [{ id: "u-1", name: "Ana", email: "ana@example.com", joinedAt: NOW, lastSessionAt: NOW, goal: 0, mentorEmail: "admin@example.com" }],
        invitedPending: 0,
        apps: [],
        events: [],
      },
      NOW,
    );
    const team = computeTeam([{ email: "admin@example.com", userId: null, name: null, lastSessionAt: null }], overview.members, [], NOW);
    render(<MetricsOverviewView overview={overview} team={{ ...team, mentor: "todos" }} />);
    expect(screen.getByRole("row", { name: /Ana/ }).textContent).toContain("A cargo: admin@example.com");
    cleanup();

    render(<MetricsOverviewView overview={overview} team={{ ...team, mentor: "admin@example.com" }} />);
    expect(screen.getByRole("row", { name: /Ana/ }).textContent).not.toContain("A cargo");
    cleanup();

    // An admin's view: no team section, no mentor column.
    render(<MetricsOverviewView overview={overview} />);
    expect(screen.queryByRole("navigation", { name: "Filtrar por quién acompaña" })).toBeNull();
    expect(screen.queryByRole("navigation", { name: "Elegir a quién mirar" })).toBeNull();
    expect(screen.getByRole("row", { name: /Ana/ }).textContent).not.toContain("A cargo");
  });

  it("builds Métricas links without default values", () => {
    expect(metricsHref("todos")).toBe("/app/admin/metricas");
    expect(metricsHref("inactivos", "owner")).toBe("/app/admin/metricas?ver=inactivos&mentor=owner");
  });

  it("explains an empty program", () => {
    render(<MetricsOverviewView overview={computeOverview({ members: [], invitedPending: 0, apps: [], events: [] }, NOW)} />);
    expect(screen.getByText("Todavía no hay usuarios")).toBeTruthy();
    expect(screen.getByText("Todavía no hay postulaciones enviadas.")).toBeTruthy();
  });
});

describe("MemberDetailView", () => {
  it("shows the member's progress per area this month", () => {
    const detail = {
      ...computeUserDetail(blank(), [], NOW),
      areas: [{ name: "Mejora continua", done: 1, total: 2, pct: 50 }],
    };
    render(<MemberDetailView member={{ name: "Ana", email: "ana@example.com", joinedAt: "2026-11-01T10:00:00.000Z" }} detail={detail} />);
    expect(screen.getByRole("heading", { name: "Avance por área este mes" })).toBeTruthy();
    const list = within(screen.getByRole("list", { name: "Avance por área" }));
    expect(list.getByText("Mejora continua").closest("li")?.textContent).toContain("1 de 2 hechos (50%)");
    expect(screen.getByText("El rombo aparece cuando sus objetivos estén en 3 áreas o más.")).toBeTruthy();
  });

  it("says so when the member has no objective with an area this month", () => {
    render(
      <MemberDetailView
        member={{ name: "Ana", email: "ana@example.com", joinedAt: "2026-11-01T10:00:00.000Z" }}
        detail={computeUserDetail(blank(), [], NOW)}
      />,
    );
    expect(screen.getByText("Este mes todavía no tiene objetivos con un área.")).toBeTruthy();
  });

  it("shows the member's numbers and never their free text", () => {
    const base = blank();
    const state = {
      ...base,
      profile: { ...base.profile, cv: "Texto del CV que la owner no debe ver, con React, TypeScript y mucho más." },
      apps: [{ ...newApp({ id: "a", fuente: "LinkedIn", estado: "Entrevista", fecha: "2026-12-03" }, "2026-12-07"), jd: "JD privada", comentarios: "nota privada" }],
    };
    const detail = computeUserDetail(state, [{ type: "login", createdAt: NOW }], NOW);
    const { container } = render(
      <MemberDetailView member={{ name: "Ana", email: "ana@example.com", joinedAt: "2026-11-01T10:00:00.000Z" }} detail={detail} />,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Ana" })).toBeTruthy();
    expect(screen.getByText(/se sumó el 01\/11\/26/)).toBeTruthy();
    expect(screen.getByText("Ingresos").nextSibling?.textContent).toBe("1");
    expect(screen.getByText("Llegó hasta Entrevista")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Postulaciones por etapa. En proceso: 1." })).toBeTruthy();
    expect(screen.getByRole("img", { name: /Postulaciones enviadas por semana/ })).toBeTruthy();
    expect(container.textContent).not.toMatch(/privada|Texto del CV/);
  });
});

describe("parseRosterFilter", () => {
  it("accepts the known filters and falls back to everyone", async () => {
    const { parseRosterFilter } = await import("./metrics-overview-view");
    expect(parseRosterFilter("atencion")).toBe("atencion");
    expect(parseRosterFilter("inactivos")).toBe("inactivos");
    expect(parseRosterFilter(["inactivos"])).toBe("todos");
    expect(parseRosterFilter(undefined)).toBe("todos");
  });
});
