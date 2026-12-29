// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { WHATSAPP_NUMBER } from "@/features/offer/domain/contact";
import { CAREER_EXTRAS, CAREER_PATH, CAREER_QUESTIONS, CAREER_STEPS, CAREER_TOOL } from "../../domain/career-content";
import { CareerPage } from "./career-page";

const buy = async () => ({ ok: false, error: "failed" }) as const;

describe("CareerPage", () => {
  afterEach(cleanup);

  it("speaks to anyone looking for a job, not only to people in IT", () => {
    const { container } = render(<CareerPage buy={buy} />);
    expect(container.textContent).not.toMatch(/\bIT\b/);
  });

  it("says what it offers and opens a chat", () => {
    render(<CareerPage buy={buy} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Tu carrera merece una estrategia.");
    for (const link of screen.getAllByRole("link", { name: "Escribinos por WhatsApp" })) {
      expect(link.getAttribute("href")).toContain(`https://wa.me/${WHATSAPP_NUMBER}?text=`);
      expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    }
  });

  it("keeps the way into the tool: in the menu and next to the first button", () => {
    render(<CareerPage buy={buy} />);
    const menu = within(screen.getByRole("navigation", { name: "Principal" }));
    expect(menu.getByRole("link", { name: "Ingresar" }).getAttribute("href")).toBe("/app");
    expect(screen.getByRole("link", { name: "Ya tengo cuenta" }).getAttribute("href")).toBe("/app");
  });

  it("floats a way into the tool that is always on screen", () => {
    render(<CareerPage buy={buy} />);
    expect(screen.getByRole("link", { name: "Ingresar a la plataforma" }).getAttribute("href")).toBe("/app");
  });

  it("leads from the menu straight to its prices", () => {
    const { container } = render(<CareerPage buy={buy} />);
    const menu = within(screen.getByRole("navigation", { name: "Principal" }));
    expect(menu.getAllByRole("link", { name: "Precios" }).map((link) => link.getAttribute("href"))).toEqual(["#precios"]);
    expect(container.querySelector("#precios")).not.toBeNull();
  });

  it("answers twelve questions, one of them about guarantees", () => {
    const { container } = render(<CareerPage buy={buy} />);
    expect(CAREER_QUESTIONS).toHaveLength(12);
    expect(container.querySelectorAll("details")).toHaveLength(12);
    expect(container.querySelector("#preguntas")).not.toBeNull();
    expect(container.textContent).toContain("no garantiza empleo ni resultados");
  });

  it("keeps the legal sentence of the footer", () => {
    render(<CareerPage buy={buy} />);
    const footer = within(screen.getByRole("contentinfo"));
    expect(footer.getByText("Te ayudamos a organizar tu búsqueda laboral, pero no garantizamos empleo ni resultados.")).toBeTruthy();
  });

  it("shows every text without script: nothing is armed, hidden or dimmed until the movement starts", () => {
    const { container } = render(<CareerPage buy={buy} />);
    expect(container.querySelector("[data-armed]")).toBeNull();
    expect(container.querySelector("[style*='visibility']")).toBeNull();
    for (const { title, detail } of [...CAREER_STEPS.steps, ...CAREER_PATH.stages]) {
      expect(screen.getByRole("heading", { name: title })).toBeTruthy();
      expect(screen.getByText(detail)).toBeTruthy();
    }
  });

  it("reads each service word once, and asks about them from a single button", () => {
    render(<CareerPage buy={buy} />);
    for (const { word } of CAREER_EXTRAS.services) expect(screen.getAllByRole("heading", { name: word })).toHaveLength(1);
    const links = screen.getAllByRole("link", { name: /Consultar/ });
    expect(links).toHaveLength(1);
    expect(decodeURIComponent(links[0].getAttribute("href") ?? "")).toContain("quiero consultar por los servicios de empleabilidad");
  });

  it("offers a free call from its own button", () => {
    render(<CareerPage buy={buy} />);
    expect(screen.getByRole("heading", { name: "Agendá tu llamada gratis" })).toBeTruthy();
    const link = screen.getByRole("link", { name: "Agendar la llamada" });
    expect(decodeURIComponent(link.getAttribute("href") ?? "")).toContain("quiero agendar mi llamada gratis");
  });

  it("names the seven things the platform does, and leads to its free week", () => {
    render(<CareerPage buy={buy} />);
    const does = [...CAREER_TOOL.screens, ...CAREER_TOOL.more];
    expect(does).toHaveLength(7);
    for (const { title } of does) expect(screen.getByRole("heading", { name: title })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Probá la plataforma gratis durante 7 días" }).getAttribute("href")).toBe("#precios");
  });
});
