// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { newApp } from "@/features/applications/domain/applications";
import { blank } from "@/features/state/domain/state";
import { computeOverview } from "../domain/overview";
import { computeUserDetail } from "../domain/user-detail";
import { AdminTabs, METRICS_PATH } from "./admin-tabs";
import { MemberDetailView } from "./member-detail-view";
import { MetricsOverviewView } from "./metrics-overview-view";

const NOW = new Date("2026-12-07T12:00:00");

afterEach(cleanup);

describe("AdminTabs", () => {
  it("links both tabs and marks the current one", () => {
    render(<AdminTabs current={METRICS_PATH} />);
    const nav = screen.getByRole("navigation", { name: "Administración" });
    expect(within(nav).getByRole("link", { name: "Accesos" }).getAttribute("href")).toBe("/app/admin");
    expect(within(nav).getByRole("link", { name: "Métricas" }).getAttribute("aria-current")).toBe("page");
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

  it("explains an empty program", () => {
    render(<MetricsOverviewView overview={computeOverview({ members: [], invitedPending: 0, apps: [], events: [] }, NOW)} />);
    expect(screen.getByText("Todavía no hay usuarios")).toBeTruthy();
    expect(screen.getByText("Todavía no hay postulaciones enviadas.")).toBeTruthy();
  });
});

describe("MemberDetailView", () => {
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
