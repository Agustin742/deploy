// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { EventView } from "@/features/events/domain/event";
import { EventsBand } from "./events-band";
import { EventsList, EventsPage } from "./events-page";

afterEach(cleanup);

const event = (patch: Partial<EventView> = {}): EventView => ({
  id: 1, name: "Noche de código", date: "2027-01-21", time: "19:00", online: false, place: "Lima", link: "https://example.com/e", image: null, hostGoing: false, going: 0, ...patch,
});

describe("EventsList", () => {
  it("shows when, where, the link, the host by name and the others as a number", () => {
    render(<EventsList events={[event({ hostGoing: true, going: 13 }), event({ id: 2, name: "Otro" })]} />);
    const [first, second] = screen.getAllByRole("article");
    expect(first.textContent).toContain("Jueves 21 de enero, 19:00");
    expect(first.textContent).toContain("Va Francisca Casas");
    expect(first.textContent).toContain("Van 13 personas de Somos Deploy");
    expect(first.querySelector("img[src*='mark']")).toBeTruthy();
    expect(within(first).getByRole("link", { name: "Ver el evento: Noche de código" }).getAttribute("href")).toBe("https://example.com/e");
    expect(second.textContent).not.toMatch(/Francisca|personas/);
    expect(second.querySelector("img[src*='mark']")).toBeNull();
    expect(within(screen.getByRole("navigation", { name: "Fechas" })).getAllByRole("link").map((link) => link.textContent)).toEqual(["21 ene", "21 ene"]);
  });

  it("gives each event its own leaf, and the last one to the frog", () => {
    render(<EventsList events={[1, 2, 3, 4].map((id) => event({ id }))} />);
    const leaves = screen.getAllByRole("article");
    expect(leaves.map(({ dataset }) => dataset.kind)).toEqual(["classic", "airmail", "squared", "frog"]);
    expect(leaves[0].dataset).toMatchObject({ day: "21", month: "enero", weekday: "jueves" });
  });

  it("does not count the host again when nobody else goes", () => {
    render(<EventsList events={[event({ hostGoing: true, going: 1 })]} />);
    expect(screen.getByText("Va Francisca Casas")).toBeTruthy();
    expect(screen.queryByText(/persona/)).toBeNull();
  });

  it("says so with no events, and when they could not be read", () => {
    render(<EventsList events={[]} />);
    expect(screen.getByText(/Todavía no hay fechas nuevas/)).toBeTruthy();
    cleanup();
    render(<EventsList events={null} />);
    expect(screen.getByText(/No pudimos cargar/)).toBeTruthy();
  });
});

it("lets members sign in to say which events they go to", () => {
  render(<EventsPage>{null}</EventsPage>);
  expect(screen.getByRole("link", { name: "Ya tengo cuenta" }).getAttribute("href")).toBe("/app?tab=eventos");
});

describe("EventsBand", () => {
  const four = [1, 2, 3, 4].map((id) => event({ id, name: `Charla ${id}`, hostGoing: true, going: 13 }));

  it("shows the next three events and leads to all of them", () => {
    render(<EventsBand events={four} />);
    const rows = screen.getAllByRole("listitem");
    expect(rows).toHaveLength(3);
    expect(rows[0].textContent).toContain("Jueves 21 de enero, 19:00. Lima. Va Francisca y 12 más de la comunidad.");
    expect(screen.getByRole("link", { name: "Ver los eventos" }).getAttribute("href")).toBe("/eventos");
  });

  it("shows the event that has the focus", () => {
    render(<EventsBand events={four} />);
    const rows = screen.getAllByRole("listitem");
    const on = () => rows.map((row) => row.hasAttribute("data-on"));
    expect(on()).toEqual([true, false, false]);
    fireEvent.focus(within(rows[2]).getByRole("link"));
    expect(on()).toEqual([false, false, true]);
  });

  it("is not there without events", () => {
    expect(render(<EventsBand events={[]} />).container.innerHTML).toBe("");
  });
});
