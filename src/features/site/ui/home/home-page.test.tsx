// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { EventView } from "@/features/events/domain/event";
import { SITE_SERVICES } from "../../domain/services";
import { EventsBand } from "./events-band";
import { HomePage } from "./home-page";

vi.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => ({ push: vi.fn() }) }));
afterEach(cleanup);

const event = (id: number): EventView => ({
  id, name: `Charla ${id}`, date: "2027-01-21", time: "19:00", online: false, place: "Lima", link: "https://example.com/e", image: null, hostGoing: false, going: 0,
});

describe("HomePage", () => {
  it("says who it is, and names the title as a whole although its letters move apart", () => {
    render(<HomePage />);
    expect(screen.getByRole("heading", { level: 1, name: "Somos Deploy" })).toBeTruthy();
  });

  it("leads to each of the four services", () => {
    render(<HomePage />);
    for (const { name, path } of SITE_SERVICES) {
      expect(screen.getByRole("link", { name: `Conocé ${name}` }).getAttribute("href")).toBe(path);
    }
  });

  it("starts each way from what the person needs, with a link from the first screen to it", () => {
    const { container } = render(<HomePage />);
    const needs = within(screen.getByRole("navigation", { name: "¿Qué necesitás?" })).getAllByRole("link");
    expect(needs.map((link) => link.textContent)).toEqual(["Tengo un negocio", "Mi equipo usa IA", "Busco trabajo", "Quiero cambiar"]);
    for (const link of needs) expect(container.querySelector(link.getAttribute("href")!)).toBeTruthy();
  });

  it("opens a chat for someone who does not know where to start", () => {
    render(<HomePage />);
    const link = screen.getByRole("link", { name: "Escribinos por WhatsApp" });
    expect(link.getAttribute("href")).toContain("https://wa.me/");
    expect(link.getAttribute("target")).toBe("_blank");
  });
});

describe("EventsBand", () => {
  it("shows the next three events and leads to all of them", () => {
    render(<EventsBand events={[1, 2, 3, 4].map(event)} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.getAllByText(/19:00\. Lima/)).toHaveLength(3);
    expect(screen.getByRole("link", { name: "Ver los eventos" }).getAttribute("href")).toBe("/eventos");
  });

  it("is not there without events", () => {
    expect(render(<EventsBand events={[]} />).container.innerHTML).toBe("");
  });
});
