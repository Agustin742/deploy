// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SESSION_PRICES } from "@/features/offer/domain/prices";
import { Prices } from "../home/prices";
import { Pricing } from "./pricing";

const buy = vi.fn();
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("Pricing", () => {
  beforeEach(() => {
    buy.mockReset().mockResolvedValue({ ok: false, error: "already_enabled" });
    render(<Pricing id="precios" title="Precios" sells="career" buy={buy} />);
  });
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it("changes every price with the country, and remembers it in the rest of the site", () => {
    click("México");
    expect(screen.getByText("MXN 918")).toBeTruthy();
    expect(screen.getByText("MXN 305")).toBeTruthy();
    cleanup();
    render(<Prices />);
    expect(screen.getByText("MXN 918")).toBeTruthy();
    expect(screen.getByRole("button", { name: "México" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("sells only what is for one's own career: the coaches have their prices in Academy", () => {
    expect(screen.getAllByRole("heading", { level: 3 }).map((title) => title.textContent)).toEqual(["Acompañamiento estratégico 1:1", "Gestión autónoma"]);
  });

  it("sends to WhatsApp whoever wants the platform alone from another country", () => {
    click("México");
    click("Ver qué incluye: Gestión autónoma");
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByText("MXN 305")).toBeTruthy();
    expect(dialog.queryByLabelText("Tu email")).toBeNull();
  });

  it("shows the price of a session in each country, with and without the discount", () => {
    for (const { country, base, promo } of SESSION_PRICES) {
      click(country);
      expect(screen.getByText(promo)).toBeTruthy();
      expect(screen.getByText(base, { selector: "s" })).toBeTruthy();
    }
  });

  it("says what the option gives and does not give before asking for anything", () => {
    expect(screen.queryByLabelText("Tu email")).toBeNull();
    click("Ver qué incluye: Acompañamiento estratégico 1:1");
    const dialog = within(screen.getByRole("dialog", { name: "Acompañamiento estratégico 1:1" }));
    expect(dialog.getByText("Acceso completo a Deploy Your Career durante 30 días")).toBeTruthy();
    expect(dialog.getByText(/Más sesiones: cada una se paga/)).toBeTruthy();
    expect(dialog.getByText("ARS 75.000")).toBeTruthy();
    fireEvent.click(dialog.getByRole("button", { name: "Cerrar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("pays a session with one email, and explains why it could not", async () => {
    click("Ver qué incluye: Acompañamiento estratégico 1:1");
    expect(screen.queryByLabelText("El email de tu cuenta de Mercado Pago")).toBeNull();
    type("Tu email", "ana@x.com");
    click("Pagar la sesión");
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("ya está habilitado"));
    expect(buy).toHaveBeenCalledWith({ planId: "session", email: "ana@x.com", payerEmail: "ana@x.com" });
  });

  it("sends to WhatsApp whoever pays a session from another country", () => {
    click("Chile");
    click("Ver qué incluye: Acompañamiento estratégico 1:1");
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByText("CLP 46.800")).toBeTruthy();
    expect(dialog.getByRole("link", { name: "Escribinos por WhatsApp" }).getAttribute("href")).toContain("wa.me");
    expect(dialog.queryByLabelText("Tu email")).toBeNull();
  });
});
