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
    expect(screen.getByText("Invitados que nunca entraron").previousSibling?.textContent).toBe("2");
    expect(screen.getByText("CVs subidos").previousSibling?.textContent).toBe("1");
    expect(screen.getByRole("link", { name: "Ana" }).getAttribute("href")).toBe("/app/admin/usuarios/u-1");
    // Without a name the email is the link text.
    expect(screen.getByRole("link", { name: "beto@example.com" })).toBeTruthy();
    expect(screen.getByText("Nunca volvió")).toBeTruthy();
    const anaRow = screen.getByRole("row", { name: /Ana/ });
    expect(within(anaRow).getByText("Hoy")).toBeTruthy();
    expect(anaRow.textContent).toContain("1 / 4");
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
    expect(screen.getByText("Ingresos").previousSibling?.textContent).toBe("1");
    expect(screen.getByRole("img", { name: /Postulaciones enviadas por semana/ })).toBeTruthy();
    expect(container.textContent).not.toMatch(/privada|Texto del CV/);
  });
});
