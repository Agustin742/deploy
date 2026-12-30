// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WHATSAPP_NUMBER } from "@/features/offer/domain/contact";
import { ACADEMY_PROGRAM } from "../../domain/academy-content";
import { AcademyPage } from "./academy-page";

vi.mock("next/navigation", () => ({ usePathname: () => "/empleo/academy" }));
const buy = vi.fn();
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("AcademyPage", () => {
  beforeEach(() => {
    buy.mockReset().mockResolvedValue({ ok: false, error: "already_enabled" });
  });
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it("says what it teaches, and leads to its price and its program", () => {
    const { container } = render(<AcademyPage buy={buy} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Aprendé a acompañar carreras.");
    for (const name of ["Quiero comenzar mi formación", "Ver el programa"]) {
      expect(container.querySelector(screen.getByRole("link", { name }).getAttribute("href")!)).not.toBeNull();
    }
  });

  it("shows the nine modules without script", () => {
    const { container } = render(<AcademyPage buy={buy} />);
    expect(ACADEMY_PROGRAM.modules).toHaveLength(9);
    for (const { title, detail } of ACADEMY_PROGRAM.modules) {
      expect(screen.getByRole("heading", { name: title })).toBeTruthy();
      expect(screen.getByText(detail)).toBeTruthy();
    }
    expect(container.querySelector("[data-armed]")).toBeNull();
  });

  it("pays the training from the page itself", async () => {
    render(<AcademyPage buy={buy} />);
    expect(screen.getByText("ARS 350.000")).toBeTruthy();
    click("Ver qué incluye y pagar: La formación");
    const dialog = within(screen.getByRole("dialog", { name: "La formación" }));
    fireEvent.change(dialog.getByLabelText("Tu email"), { target: { value: "ana@example.com" } });
    fireEvent.click(dialog.getByRole("button", { name: "Pagar la formación" }));
    expect(buy).toHaveBeenCalledWith({ planId: "training", email: "ana@example.com", payerEmail: "ana@example.com" });
    expect(await dialog.findByText(/ya está habilitado/)).toBeTruthy();
  });

  it("lets a coach pay the platform by month, with the email of the account that pays, or by year", async () => {
    render(<AcademyPage buy={buy} />);
    click("Ver qué incluye y pagar: Solo la plataforma");
    const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
    type("Tu email", "carla@x.com");
    type("El email de tu cuenta de Mercado Pago", "pago@x.com");
    click("Empezar el mes gratis");
    await waitFor(() => expect(buy).toHaveBeenCalledWith({ planId: "coach-month", email: "carla@x.com", payerEmail: "pago@x.com" }));
    await screen.findByRole("button", { name: "Empezar el mes gratis" });
    click("Por año");
    expect(within(screen.getByRole("dialog")).getByText("ARS 500.000")).toBeTruthy();
    click("Pagar el año");
    await waitFor(() => expect(buy).toHaveBeenLastCalledWith({ planId: "coach-year", email: "carla@x.com", payerEmail: "carla@x.com" }));
  });

  it("changes the prices with the country, and sends the payment to a chat outside Argentina", () => {
    render(<AcademyPage buy={buy} />);
    click("España");
    expect(screen.getByText("203 €")).toBeTruthy();
    expect(screen.getByText("29 €")).toBeTruthy();
    click("Ver qué incluye y pagar: La formación");
    expect(screen.queryByLabelText("Tu email")).toBeNull();
  });

  it("does not promise what is not decided: the start week without an exact day, no official title, no clients", () => {
    const { container } = render(<AcademyPage buy={buy} />);
    expect(container.textContent).toContain("Primera semana de febrero de 2027");
    expect(container.textContent).not.toContain("fecha a confirmar");
    expect(container.textContent).toContain("No es una habilitación profesional oficial");
    expect(container.textContent).toContain("no garantizamos clientes ni ingresos");
    expect(container.textContent).not.toMatch(/certificad|clientes reales/i);
  });

  it("closes with a chat about Academy", () => {
    render(<AcademyPage buy={buy} />);
    const link = within(screen.getByRole("contentinfo")).getByRole("link", { name: "Escribinos por WhatsApp" });
    expect(link.getAttribute("href")).toContain(`https://wa.me/${WHATSAPP_NUMBER}?text=`);
    expect(decodeURIComponent(link.getAttribute("href")!)).toContain("Deploy Your Career Academy");
  });
});
