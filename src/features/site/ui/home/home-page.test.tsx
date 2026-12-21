// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SITE_SERVICES } from "../../domain/services";
import { HomePage } from "./home-page";

vi.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => ({ push: vi.fn() }) }));
afterEach(cleanup);

describe("HomePage", () => {
  it("says who it is, and names the title as a whole although its letters move apart", () => {
    render(<HomePage />);
    expect(screen.getByRole("heading", { level: 1, name: "Somos Deploy" })).toBeTruthy();
  });

  it("leaves the way into the tool out of the menu: the tool belongs to Deploy Your Career", () => {
    render(<HomePage />);
    const menu = within(screen.getByRole("navigation", { name: "Principal" }));
    expect(menu.queryByRole("link", { name: "Ingresar" })).toBeNull();
    expect(menu.getByRole("link", { name: "Precios" }).getAttribute("href")).toBe("#contacto");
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
