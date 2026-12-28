// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { WHATSAPP_NUMBER } from "@/features/offer/domain/contact";
import { SESSION_PRICES } from "@/features/offer/domain/prices";
import { YOURSELF_PRICE, YOURSELF_QUESTIONS, YOURSELF_SAYINGS, YOURSELF_SESSIONS } from "../../domain/yourself-content";
import { YourselfPage } from "./yourself-page";

describe("YourselfPage", () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it("says what it offers and opens a chat about Deploy Yourself", () => {
    render(<YourselfPage />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Cuatro sesiones para algo que querés cambiar.");
    const links = screen.getAllByRole("link", { name: "Escribinos por WhatsApp" });
    expect(links).toHaveLength(3);
    for (const link of links) {
      expect(link.getAttribute("href")).toContain(`https://wa.me/${WHATSAPP_NUMBER}?text=`);
      expect(decodeURIComponent(link.getAttribute("href") ?? "")).toContain("Deploy Yourself");
      expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    }
  });

  it("has the sections of the page in the menu, without the way into the tool of Deploy Your Career", () => {
    render(<YourselfPage />);
    const menu = within(screen.getByRole("navigation", { name: "Principal" }));
    expect(menu.queryByRole("link", { name: "Ingresar" })).toBeNull();
    expect(menu.getByRole("link", { name: "Precios" }).getAttribute("href")).toBe("#precio");
    expect(menu.getByRole("link", { name: "Las sesiones" }).getAttribute("href")).toBe("#sesiones");
  });

  it("shows every text without script: nothing is armed, hidden or dimmed until the movement starts", () => {
    const { container } = render(<YourselfPage />);
    expect(container.querySelector("[data-armed]")).toBeNull();
    for (const saying of YOURSELF_SAYINGS) expect(screen.getByText(saying)).toBeTruthy();
    expect(container.querySelectorAll("details")).toHaveLength(YOURSELF_QUESTIONS.length);
    expect(container.querySelectorAll("[style*='visibility']")).toHaveLength(0);
  });

  it("has no draft mark left, and says it does not take emergencies", () => {
    const { container } = render(<YourselfPage />);
    expect(container.textContent).not.toMatch(/a completar|a confirmar|Matrícula|la foto/i);
    expect(screen.getByText("No atendemos urgencias.")).toBeTruthy();
  });

  it("reads each session word once: the painted copy is hidden from screen readers", () => {
    render(<YourselfPage />);
    const names = screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
    expect(names).toEqual(YOURSELF_SESSIONS.sessions.map(({ word }) => `${word}${word}`));
    for (const { word } of YOURSELF_SESSIONS.sessions) {
      expect(screen.getAllByRole("heading", { name: word, level: 3 })).toHaveLength(1);
    }
  });

  it("charges in every country the four sessions at the price of one, less 10%", () => {
    const amount = (price: string) => Number(price.replace(/[^\d,]/g, "").replace(",", "."));
    expect(YOURSELF_PRICE.prices.map(({ country }) => country)).toEqual(SESSION_PRICES.map(({ country }) => country));
    YOURSELF_PRICE.prices.forEach((price, i) => {
      const expected = amount(SESSION_PRICES[i].promo) * 4 * 0.9;
      expect(Math.abs(amount(price.amount) / expected - 1)).toBeLessThan(0.005);
    });
  });

  it("changes the price with the country", () => {
    render(<YourselfPage />);
    expect(screen.getByText(/Argentina: ARS 270\.000\./)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "España" }));
    expect(screen.getByText(/España: 156 €\./)).toBeTruthy();
    expect(screen.getByText("Es el valor de las cuatro juntas.")).toBeTruthy();
  });
});
