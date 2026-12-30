// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SESSION_PRICES } from "@/features/offer/domain/prices";
import { BUSINESS_PRICE } from "../../domain/business-content";
import { FRANCISCA_LINKEDIN } from "../../domain/contact";
import { HOME_HERO } from "../../domain/home-content";
import { SITE_SERVICES } from "../../domain/services";
import { YOURSELF_PRICE } from "../../domain/yourself-content";
import { HomePage } from "./home-page";

vi.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => ({ push: vi.fn() }) }));
afterEach(cleanup);

describe("HomePage", () => {
  it("opens with the slogan, and names the title as a whole although its letters move apart", () => {
    render(<HomePage />);
    expect(screen.getByRole("heading", { level: 1, name: "Diseñamos nuevas posibilidades." })).toBeTruthy();
    // Search engines read the text, not the label: the words must not run together.
    expect(screen.getByRole("heading", { level: 1 }).textContent?.trim()).toBe("Diseñamos nuevas posibilidades.");
  });

  it("leaves the way into the tool out of the menu: the tool belongs to Deploy Your Career", () => {
    render(<HomePage />);
    const menu = within(screen.getByRole("navigation", { name: "Principal" }));
    expect(menu.queryByRole("link", { name: "Ingresar" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Ingresar a la plataforma" })).toBeNull();
  });

  it("leads from the menu to a section with the price of every service, or how to ask for it", () => {
    const { container } = render(<HomePage />);
    const menu = within(screen.getByRole("navigation", { name: "Principal" }));
    const href = menu.getByRole("link", { name: "Precios" }).getAttribute("href")!;
    const prices = within(container.querySelector<HTMLElement>(href)!);
    const rows = prices.getAllByRole("link").map((link) => [link.getAttribute("href"), link.textContent]);
    expect(rows.map(([path]) => path)).toEqual(["/empleo#precios", "/empleo/academy#precio", "/negocios#precio", "/personal#precio"]);
    expect(rows[0][1]).toContain(SESSION_PRICES[0].promo);
    expect(rows[1][1]).toContain("ARS 350.000");
    expect(rows[2][1]).toContain(`USD ${BUSINESS_PRICE.amount}`);
    expect(rows[2][1]).toContain("para equipos, a medida");
    expect(rows[3][1]).toContain(YOURSELF_PRICE.prices[0].amount);
  });

  it("says what the company does on the first screen, with a chat one click away", () => {
    const { container } = render(<HomePage />);
    const hero = container.querySelector<HTMLElement>('[data-part="hero"]')!;
    expect(hero.textContent).toContain(HOME_HERO.lead);
    expect(within(hero).getByRole("link", { name: "Construyamos tu próximo paso" }).getAttribute("href")).toContain("https://wa.me/");
  });

  it("tells the philosophy and the experience of Deploy", () => {
    render(<HomePage />);
    expect(screen.getByRole("heading", { name: "Una visión humanista del futuro del trabajo." })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Cada proyecto merece una atención extraordinaria." })).toBeTruthy();
  });

  it("leads to the LinkedIn of Francisca", () => {
    render(<HomePage />);
    expect(screen.getByRole("link", { name: "Ver LinkedIn" }).getAttribute("href")).toBe(FRANCISCA_LINKEDIN.href);
  });

  it("starts with the opening, decided before the first paint", () => {
    expect(renderToString(<HomePage />)).toContain("data-site-opening");
  });

  it("says what each way is about: applied psychology for whoever leads a project", () => {
    const { container } = render(<HomePage />);
    expect(container.querySelector("#quiero-cambiar")!.textContent).toContain("Quiero crecer a la altura de mis proyectos");
    expect(container.querySelector("#quiero-cambiar")!.textContent).toContain("Psicología aplicada a quienes construyen.");
    expect(container.querySelector("#tengo-un-negocio")!.textContent).toContain("depende solo de vos, y formación en IA para tu equipo.");
    expect(container.textContent).not.toContain("cambiar algo propio");
  });

  it("leads to each of the three services", () => {
    render(<HomePage />);
    for (const { name, path } of SITE_SERVICES) {
      expect(screen.getByRole("link", { name: `Conocé ${name}` }).getAttribute("href")).toBe(path);
    }
  });

  it("opens Deploy Your Career in two: my career, or the careers of others", () => {
    const { container } = render(<HomePage />);
    const links = within(container.querySelector<HTMLElement>("#busco-trabajo")!).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["/empleo", "/empleo/academy"]);
  });

  it("starts each way from what the person needs, with a link from the first screen to the page of the service", () => {
    render(<HomePage />);
    const needs = within(screen.getByRole("navigation", { name: "¿Qué necesitás?" })).getAllByRole("link");
    expect(needs.map((link) => link.textContent)).toEqual(["Tengo un negocio", "Quiero crecer en mi carrera", "Tengo nuevos desafíos profesionales"]);
    expect(needs.map((link) => link.getAttribute("href"))).toEqual(SITE_SERVICES.map(({ path }) => path));
  });

  it("opens a chat for someone who does not know where to start", () => {
    render(<HomePage />);
    const link = screen.getByRole("link", { name: "Conversemos" });
    expect(link.getAttribute("href")).toContain("https://wa.me/");
    expect(link.getAttribute("target")).toBe("_blank");
  });
});
