// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { WHATSAPP_NUMBER } from "@/features/offer/domain/contact";
import { OFERTA } from "@/features/offer/domain/offer";
import { SESSION_PRICES } from "@/features/offer/domain/prices";
import { CAREER_EXTRAS, CAREER_QUESTIONS, CAREER_STEPS } from "../../domain/career-content";
import { CareerPage } from "./career-page";

describe("CareerPage", () => {
  afterEach(cleanup);

  it("speaks to anyone looking for a job, not only to people in IT", () => {
    const { container } = render(<CareerPage />);
    expect(container.textContent).not.toMatch(/\bIT\b/);
  });

  it("says what it offers and opens a chat", () => {
    render(<CareerPage />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Te acompañamos a buscar trabajo.");
    for (const link of screen.getAllByRole("link", { name: "Escribinos por WhatsApp" })) {
      expect(link.getAttribute("href")).toContain(`https://wa.me/${WHATSAPP_NUMBER}?text=`);
      expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    }
  });

  it("keeps the way into the tool: in the menu and next to the first button", () => {
    render(<CareerPage />);
    const menu = within(screen.getByRole("navigation", { name: "Principal" }));
    expect(menu.getByRole("link", { name: "Ingresar" }).getAttribute("href")).toBe("/app");
    expect(screen.getByRole("link", { name: "Ya tengo cuenta" }).getAttribute("href")).toBe("/app");
  });

  it("leads from the menu straight to its prices", () => {
    const { container } = render(<CareerPage />);
    const menu = within(screen.getByRole("navigation", { name: "Principal" }));
    expect(menu.getAllByRole("link", { name: "Precios" }).map((link) => link.getAttribute("href"))).toEqual(["#precios"]);
    expect(container.querySelector("#precios")).not.toBeNull();
  });

  it("shows the price of each country, with and without the discount", () => {
    render(<CareerPage />);
    for (const { country, base, promo } of SESSION_PRICES) {
      fireEvent.click(screen.getByRole("button", { name: country }));
      expect(screen.getByText(new RegExp(`${country}: ${promo.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\.`))).toBeTruthy();
      expect(screen.getByText(base, { selector: "s" })).toBeTruthy();
    }
  });

  it("answers twelve questions, one of them about guarantees", () => {
    const { container } = render(<CareerPage />);
    expect(CAREER_QUESTIONS).toHaveLength(12);
    expect(container.querySelectorAll("details")).toHaveLength(12);
    expect(container.querySelector("#preguntas")).not.toBeNull();
    expect(container.textContent).toContain("no garantiza empleo ni resultados");
  });

  it("keeps the legal sentence of the footer", () => {
    render(<CareerPage />);
    const footer = within(screen.getByRole("contentinfo"));
    expect(footer.getByText("Te ayudamos a organizar tu búsqueda laboral, pero no garantizamos empleo ni resultados.")).toBeTruthy();
  });

  it("shows every text without script: nothing is armed, hidden or dimmed until the movement starts", () => {
    const { container } = render(<CareerPage />);
    expect(container.querySelector("[data-armed]")).toBeNull();
    expect(container.querySelector("[style*='visibility']")).toBeNull();
    for (const { title, detail } of CAREER_STEPS) {
      expect(screen.getByRole("heading", { name: title })).toBeTruthy();
      expect(screen.getByText(detail)).toBeTruthy();
    }
  });

  it("reads each service word once, and asks about the service of the catalogue", () => {
    render(<CareerPage />);
    const catalogue = OFERTA.productos.map((product) => product.n);
    for (const { productName, word } of CAREER_EXTRAS.services) {
      expect(catalogue).toContain(productName);
      expect(screen.getAllByRole("heading", { name: word })).toHaveLength(1);
      const link = screen.getByRole("link", { name: `Consultar: ${productName}` });
      expect(decodeURIComponent(link.getAttribute("href") ?? "")).toContain(`quiero consultar por ${productName}`);
    }
  });

  it("asks about the free review from its own button", () => {
    render(<CareerPage />);
    const link = screen.getByRole("link", { name: "Pedir la revisión" });
    expect(decodeURIComponent(link.getAttribute("href") ?? "")).toContain("Diagnóstico inicial de CV y LinkedIn");
  });
});
