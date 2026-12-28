// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SiteMenu } from "./site-menu";

vi.mock("next/navigation", () => ({ usePathname: () => "/negocios" }));
afterEach(cleanup);

const SERVICES = [
  ["Your Career", "/empleo"],
  ["Your Business", "/negocios"],
  ["Your Team", "/equipos-ia"],
  ["Yourself", "/personal"],
];
const renderMenu = () => render(<SiteMenu sections={[{ href: "#programa", label: "El programa" }]} pricesHref="#precio" appLink />);

describe("SiteMenu", () => {
  it("has the four services in the middle, and marks the one on screen", () => {
    renderMenu();
    const links = within(screen.getByRole("navigation", { name: "Servicios" })).getAllByRole("link");
    expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual(SERVICES);
    expect(links.map((link) => link.getAttribute("aria-current"))).toEqual([null, "page", null, null]);
  });

  it("opens on phones with every link, and says who each service is for", () => {
    renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "Menú" }));
    const panel = within(screen.getByRole("dialog", { name: "Menú" }));
    expect(panel.getByRole("link", { name: /Your Career.*Busco trabajo/ }).getAttribute("href")).toBe("/empleo");
    for (const name of ["El programa", "Precios", "Ingresar", "Contacto"]) expect(panel.getByRole("link", { name })).toBeTruthy();
  });

  it("closes with its button and when a link is followed", () => {
    renderMenu();
    const open = () => fireEvent.click(screen.getByRole("button", { name: "Menú" }));
    open();
    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    open();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("link", { name: "Contacto" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
