// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SiteMenu } from "./site-menu";

vi.mock("next/navigation", () => ({ usePathname: () => "/negocios" }));
afterEach(cleanup);

const SERVICES = [
  ["Your Career", "/empleo"],
  ["Your Business", "/negocios"],
  ["Yourself", "/personal"],
];
const renderMenu = () => render(<SiteMenu sections={[{ href: "#programa", label: "El programa" }]} pricesHref="#precio" appLink />);

describe("SiteMenu", () => {
  it("has the three services in the middle, and marks the one on screen", () => {
    renderMenu();
    const links = within(screen.getByRole("navigation", { name: "Servicios" })).getAllByRole("link");
    expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual(SERVICES);
    expect(links.map((link) => link.getAttribute("aria-current"))).toEqual([null, "page", null]);
  });

  it("opens Your Career in two under the mouse, and closes when it leaves", () => {
    renderMenu();
    const services = within(screen.getByRole("navigation", { name: "Servicios" }));
    const arrow = services.getByRole("button", { name: "Opciones de Your Career" });
    const area = arrow.parentElement!;
    fireEvent.pointerEnter(area, { pointerType: "mouse" });
    expect(services.getByRole("link", { name: /^Academy/ }).getAttribute("href")).toBe("/empleo/academy");
    expect(within(services.getByRole("list")).getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(["/empleo", "/empleo/academy"]);
    fireEvent.pointerLeave(area, { pointerType: "mouse" });
    expect(services.queryByRole("link", { name: /^Academy/ })).toBeNull();
  });

  it("opens the two ways with the arrow too, and Escape closes them", () => {
    renderMenu();
    const arrow = screen.getByRole("button", { name: "Opciones de Your Career" });
    fireEvent.click(arrow);
    expect(arrow.getAttribute("aria-expanded")).toBe("true");
    fireEvent.keyDown(screen.getByRole("link", { name: /^Academy/ }), { key: "Escape" });
    expect(arrow.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(arrow);
  });

  it("opens on phones with every link, and says who each service is for", () => {
    renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "Menú" }));
    const panel = within(screen.getByRole("dialog", { name: "Menú" }));
    expect(panel.getByRole("link", { name: /Your Career.*Quiero crecer en mi carrera/ }).getAttribute("href")).toBe("/empleo");
    expect(panel.getByRole("link", { name: /^Academy/ }).getAttribute("href")).toBe("/empleo/academy");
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
