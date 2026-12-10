// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { computeOverview } from "@/features/admin-metrics/domain/overview";
import { computeReachOut } from "../domain/reach-out";
import { ReachOutPanel } from "./reach-out-panel";

const NOW = new Date("2026-12-08T12:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000);

afterEach(cleanup);

describe("ReachOutPanel", () => {
  it("lists who to contact with the reason, the last contact and a link to the member", () => {
    const { members } = computeOverview(
      {
        members: [
          { id: "u-1", name: "Ana", email: "ana@example.com", joinedAt: daysAgo(60), lastSessionAt: daysAgo(9), goal: 0 },
          { id: "u-2", name: "", email: "beto@example.com", joinedAt: daysAgo(60), lastSessionAt: null, goal: 0 },
        ],
        invitedPending: 0,
        apps: [{ userId: "u-1", fecha: "2026-11-01", fuente: "LinkedIn", estado: "Postulado" }],
        events: [],
      },
      NOW,
    );
    render(<ReachOutPanel entries={computeReachOut(members, new Map([["u-2", daysAgo(12)]]), NOW)} />);
    const section = screen.getByRole("region", { name: /Para contactar/ });
    const ana = within(section).getByRole("link", { name: /Ana/ });
    expect(ana.getAttribute("href")).toBe("/app/admin/usuarios/u-1");
    expect(within(ana).getByText("9 días sin entrar")).toBeTruthy();
    expect(ana.getAttribute("title")).toBe("Hace 9 días que no entra. Sin contactos registrados.");
    const beto = within(section).getByRole("link", { name: /beto@example.com/ });
    expect(within(beto).getByText("nunca volvió")).toBeTruthy();
    expect(beto.getAttribute("title")).toBe("No volvió después de registrarse. Último contacto hace 12 días.");
  });

  it("says who asked for help, ahead of the reason they would be listed for", () => {
    const { members } = computeOverview(
      {
        members: [{ id: "u-1", name: "Ana", email: "ana@example.com", joinedAt: daysAgo(60), lastSessionAt: NOW, goal: 0 }],
        invitedPending: 0,
        apps: [],
        events: [],
      },
      NOW,
    );
    render(<ReachOutPanel entries={computeReachOut(members, new Map(), NOW, new Map([["u-1", daysAgo(1)]]))} />);
    const ana = within(screen.getByRole("region", { name: /Para contactar/ })).getByRole("link", { name: /Ana/ });
    expect(within(ana).getByText("pidió ayuda")).toBeTruthy();
    expect(ana.getAttribute("title")).toMatch(/^Pidió ayuda: mirá su Seguimiento\. /);
  });

  it("folds members past the third behind +N", () => {
    const { members } = computeOverview(
      {
        members: Array.from({ length: 6 }, (_, i) => ({
          id: `u-${i}`,
          name: `Persona ${i}`,
          email: `p${i}@example.com`,
          joinedAt: daysAgo(60),
          lastSessionAt: null,
          goal: 0,
        })),
        invitedPending: 0,
        apps: [],
        events: [],
      },
      NOW,
    );
    render(<ReachOutPanel entries={computeReachOut(members, new Map(), NOW)} />);
    expect(screen.getByText("+3")).toBeTruthy();
    expect(screen.getAllByRole("link")).toHaveLength(6);
  });

  it("says when nobody needs a message", () => {
    render(<ReachOutPanel entries={[]} />);
    expect(screen.getByText(/Nadie por ahora/)).toBeTruthy();
  });
});
