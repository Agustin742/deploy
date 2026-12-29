// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { WHATSAPP_NUMBER } from "@/features/offer/domain/contact";
import { BUSINESS_AUDIENCE, BUSINESS_HAND_OVER, BUSINESS_PROGRAM, BUSINESS_QUESTIONS } from "../../domain/business-content";
import { TEAM_OFFER, TEAM_QUESTIONS, TEAM_TOPICS } from "../../domain/team-content";
import { BusinessPage } from "./business-page";

describe("BusinessPage", () => {
  afterEach(cleanup);

  it("says what it offers and opens a chat about the business", () => {
    render(<BusinessPage />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Dejá de ser el cuello de botella de tu empresa.");
    for (const link of screen.getAllByRole("link", { name: "Reservá una llamada gratuita" })) {
      expect(link.getAttribute("href")).toContain(`https://wa.me/${WHATSAPP_NUMBER}?text=`);
      expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    }
  });

  it("leaves the way into the tool out of the menu: the tool belongs to Deploy Your Career", () => {
    const { container } = render(<BusinessPage />);
    const menu = within(screen.getByRole("navigation", { name: "Principal" }));
    expect(menu.queryByRole("link", { name: "Ingresar" })).toBeNull();
    expect(menu.getByRole("link", { name: "Precios" }).getAttribute("href")).toBe("#precio");
    expect(container.querySelector("#precio")).not.toBeNull();
  });

  it("shows every text without script: nothing is dimmed until the movement starts", () => {
    const { container } = render(<BusinessPage />);
    expect(container.querySelector("[data-armed]")).toBeNull();
    expect(container.textContent).toContain(BUSINESS_AUDIENCE.paragraphs[0]);
    expect(container.querySelectorAll("details")).toHaveLength(BUSINESS_QUESTIONS.length + TEAM_QUESTIONS.length);
  });

  it("opens one session at a time", () => {
    render(<BusinessPage />);
    const sessionButtons = BUSINESS_PROGRAM.sessions.map(({ title }) => screen.getByRole("button", { name: new RegExp(title) }));
    const opened = () => sessionButtons.map((b) => b.getAttribute("aria-expanded"));
    expect(opened()).toEqual(["true", "false", "false", "false", "false", "false"]);
    fireEvent.click(sessionButtons[3]);
    expect(opened()).toEqual(["false", "false", "false", "true", "false", "false"]);
  });

  it("leads from the first screen to the training for teams, which has its own chat", () => {
    const { container } = render(<BusinessPage />);
    const intro = within(container.querySelector<HTMLElement>('[data-part="intro"]')!);
    expect(intro.getByRole("link", { name: "Ver la formación para equipos" }).getAttribute("href")).toBe("#equipo");
    const team = within(container.querySelector<HTMLElement>("#equipo")!);
    expect(team.getByRole("heading", { level: 2, name: TEAM_OFFER.title })).toBeTruthy();
    const ask = screen.getByRole("link", { name: TEAM_OFFER.action });
    expect(decodeURIComponent(ask.getAttribute("href") ?? "")).toContain("formación para mi equipo");
  });

  it("names each topic of the training as a whole, with its letters hidden from screen readers", () => {
    render(<BusinessPage />);
    for (const { title, description } of TEAM_TOPICS.topics) {
      const letters = screen.getByRole("heading", { level: 3, name: title }).querySelectorAll("span");
      expect(letters).toHaveLength(title.length);
      letters.forEach((letter) => expect(letter.getAttribute("aria-hidden")).toBe("true"));
      expect(screen.getByText(description)).toBeTruthy();
    }
  });

  it("says who does each task the owner hands over, and lets them ask without the program", () => {
    render(<BusinessPage />);
    for (const { task, after } of BUSINESS_HAND_OVER.tasks) {
      expect(screen.getByRole("heading", { level: 3, name: task })).toBeTruthy();
      expect(screen.getByText(after)).toBeTruthy();
    }
    expect(screen.getByRole("link", { name: BUSINESS_HAND_OVER.action }).getAttribute("href")).toContain("https://wa.me/");
  });
});
