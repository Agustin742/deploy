// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { WHATSAPP_NUMBER } from "@/features/offer/domain/contact";
import { TEAM_PEOPLE, TEAM_QUESTIONS, TEAM_TOPICS } from "../../domain/team-content";
import { TeamPage } from "./team-page";

describe("TeamPage", () => {
  afterEach(cleanup);

  it("says what it offers and opens a chat about the team", () => {
    render(<TeamPage />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Formación para equipos que empezaron a usar IA.",
    );
    const links = screen.getAllByRole("link", { name: "Pedí una reunión" });
    expect(links).toHaveLength(3);
    for (const link of links) {
      expect(link.getAttribute("href")).toContain(`https://wa.me/${WHATSAPP_NUMBER}?text=`);
      expect(decodeURIComponent(link.getAttribute("href") ?? "")).toContain("formación para mi equipo");
      expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    }
  });

  it("has the menu entries of its own sections, without the way into the tool of Deploy Your Career", () => {
    render(<TeamPage />);
    const menu = within(screen.getByRole("navigation", { name: "Principal" }));
    expect(menu.getByRole("link", { name: "Los temas" }).getAttribute("href")).toBe("#temas");
    expect(menu.getByRole("link", { name: "Cómo se arma" }).getAttribute("href")).toBe("#como");
    expect(menu.queryByRole("link", { name: "Ingresar" })).toBeNull();
    expect(menu.getByRole("link", { name: "Precios" }).getAttribute("href")).toBe("/#cuanto-cuesta");
  });

  it("shows every text without script: nothing is dimmed or hidden until the movement starts", () => {
    const { container } = render(<TeamPage />);
    expect(container.querySelector("[data-armed]")).toBeNull();
    expect(
      container.querySelectorAll(
        '[data-part="intro"][style], [data-part="opening"][style], [data-part="topic-title"] span[style]',
      ),
    ).toHaveLength(0);
    expect(container.textContent).toContain("Que el equipo acuerde cómo usarla");
    expect(container.textContent).toContain(TEAM_TOPICS.topics[2].description);
    expect(container.querySelectorAll("details")).toHaveLength(TEAM_QUESTIONS.length);
  });

  it("names each topic as a whole, with its letters hidden from screen readers", () => {
    render(<TeamPage />);
    for (const { title } of TEAM_TOPICS.topics) {
      const heading = screen.getByRole("heading", { level: 3, name: title });
      const letters = heading.querySelectorAll("span");
      expect(letters).toHaveLength(title.length);
      letters.forEach((letter) => expect(letter.getAttribute("aria-hidden")).toBe("true"));
    }
  });

  it("shows the facts about both people, without any draft mark left", () => {
    const { container } = render(<TeamPage />);
    for (const { facts } of TEAM_PEOPLE.people) {
      for (const { label } of facts) expect(screen.getByText(label)).toBeTruthy();
    }
    expect(container.textContent).not.toMatch(/a completar|a confirmar|Borrador|la foto/i);
  });

  it("links only Francisca to LinkedIn", () => {
    render(<TeamPage />);
    const links = screen.getAllByRole("link", { name: "Ver su LinkedIn" });
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute("href")).toBe("https://www.linkedin.com/in/founderofdeploy/");
  });
});
