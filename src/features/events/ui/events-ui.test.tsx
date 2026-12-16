// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EventView, MyEventView } from "../domain/event";
import { loadEvents, removeEvent, saveEvent, setGoing, setHostGoing } from "../infrastructure/event-actions";
import { AttendEventsContainer } from "./attend-events-container";
import { EventsBanner } from "./events-banner";
import { OwnerEventsContainer } from "./owner-events-container";
import { PublicEventsView } from "./public-events-view";

vi.mock("@/shared/lib/shrink-image", () => ({ shrinkImage: vi.fn(async () => "data:image/jpeg;base64,/9j/AAAA") }));

const event = (patch: Partial<EventView> = {}): EventView => ({
  id: 1, name: "Noche de código", date: "2027-01-21", time: "19:00", online: false, place: "Lima", link: "https://example.com/e", image: null, hostGoing: false, going: 0, ...patch,
});
const TODAY = "2026-12-16";
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  vi.clearAllMocks();
  window.scrollTo = vi.fn() as never;
});
afterEach(cleanup);

describe("public page", () => {
  it("shows when, where, the link, the host by name and the others as a number", () => {
    render(<PublicEventsView events={[event({ hostGoing: true, going: 13 }), event({ id: 2, name: "Otro" })]} />);
    const [first, second] = screen.getAllByRole("article");
    expect(first.textContent).toContain("Jueves 21 de enero, 19:00");
    expect(first.textContent).toContain("Va Francisca Casas");
    expect(first.textContent).toContain("Van 13 personas de Somos Deploy");
    expect(first.querySelector("img[src*=brand-mark]")).toBeTruthy();
    expect(within(first).getByRole("link", { name: "Ver el evento: Noche de código" }).getAttribute("href")).toBe("https://example.com/e");
    expect(second.textContent).not.toMatch(/Francisca|personas/);
    expect(second.querySelector("img")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("does not count the host again when nobody else goes", () => {
    render(<PublicEventsView events={[event({ hostGoing: true, going: 1 })]} />);
    expect(screen.getByText("Va Francisca Casas")).toBeTruthy();
    expect(screen.queryByText(/persona/)).toBeNull();
  });

  it("says so with no events, and when they could not be read", () => {
    render(<PublicEventsView events={[]} />);
    expect(screen.getByText(/Todavía no hay fechas nuevas/)).toBeTruthy();
    cleanup();
    render(<PublicEventsView events={null} />);
    expect(screen.getByText(/No pudimos cargar/)).toBeTruthy();
  });
});

describe("landing banner", () => {
  it("invites to the events page with the next event and at most three cards", () => {
    const { container } = render(<EventsBanner events={[1, 2, 3, 4].map((id) => event({ id, hostGoing: true, going: 13 }))} />);
    expect(screen.getByRole("link", { name: "Ver los eventos" }).getAttribute("href")).toBe("/eventos");
    expect(container.textContent).toContain("El próximo: jueves 21 de enero, Lima. Va Francisca y 12 más de la comunidad.");
    expect(container.querySelectorAll(".lp-held")).toHaveLength(3);
  });

  it("is not there without events", () => {
    expect(render(<EventsBanner events={[]} />).container.innerHTML).toBe("");
  });
});

describe("members and admins", () => {
  const mine = (patch: Partial<MyEventView> = {}): MyEventView => ({ ...event({ going: 5 }), mine: false, ...patch });
  const voy = () => screen.getByRole("button", { name: "Voy: Noche de código" });

  it("says Voy and takes it back, with the count following", async () => {
    vi.mocked(loadEvents).mockResolvedValueOnce({ ok: true, events: [mine()] });
    vi.mocked(setGoing).mockResolvedValueOnce({ ok: true, events: [mine({ mine: true, going: 6 })] });
    render(<AttendEventsContainer heading={null} />);
    await waitFor(() => expect(voy().getAttribute("aria-pressed")).toBe("false"));
    fireEvent.click(voy());
    expect(voy().getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("Van 6 personas de Somos Deploy")).toBeTruthy();
    expect(setGoing).toHaveBeenCalledWith(1, true);
    await waitFor(() => {
      fireEvent.click(voy());
      expect(setGoing).toHaveBeenLastCalledWith(1, false);
    });
  });

  it("puts the answer back when it could not be saved", async () => {
    vi.mocked(loadEvents).mockResolvedValueOnce({ ok: true, events: [mine()] });
    render(<AttendEventsContainer heading={null} />);
    await waitFor(voy);
    fireEvent.click(voy());
    expect(await screen.findByText(/No pudimos guardar tu respuesta/)).toBeTruthy();
    expect(voy().getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByText("Van 5 personas de Somos Deploy")).toBeTruthy();
  });

  it("explains an empty list and a failed load", async () => {
    render(<AttendEventsContainer heading={null} />);
    expect(await screen.findByText("No hay eventos por ahora")).toBeTruthy();
    cleanup();
    vi.mocked(loadEvents).mockRejectedValueOnce(new Error("offline"));
    render(<AttendEventsContainer heading={null} />);
    expect(await screen.findByText(/No pudimos cargar los eventos/)).toBeTruthy();
  });
});

describe("owner", () => {
  it("publishes an event, seeing the card while filling it in", async () => {
    vi.mocked(saveEvent).mockResolvedValueOnce({ ok: true, events: [event({ hostGoing: true, going: 1 })] });
    render(<OwnerEventsContainer initial={[]} today={TODAY} />);
    click("Agregar evento");
    expect(document.activeElement?.textContent).toBe("Nuevo evento");
    click("Publicar evento");
    expect(saveEvent).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(screen.getByLabelText(/^¿Cómo se llama\?/));
    expect(screen.getByText("Falta la fecha")).toBeTruthy();
    fireEvent.change(document.activeElement!, { target: { value: "Noche de código" } });
    fireEvent.change(screen.getByLabelText(/^¿Qué día\?/), { target: { value: "2027-01-21" } });
    type("Ciudad o lugar", "Lima");
    fireEvent.change(screen.getByLabelText(/^Link del evento/), { target: { value: "https://example.com/e" } });
    expect(screen.getByRole("article").textContent).toContain("Jueves 21 de enero");
    fireEvent.change(screen.getByLabelText("Imagen del evento"), { target: { files: [new File(["x"], "a.png", { type: "image/png" })] } });
    await screen.findByRole("button", { name: "Cambiar imagen" });
    click("Publicar evento");
    expect(saveEvent).toHaveBeenCalledWith({
      name: "Noche de código", date: "2027-01-21", time: "", online: false, place: "Lima", link: "https://example.com/e", hostGoing: true, image: "data:image/jpeg;base64,/9j/AAAA",
    });
    expect(await screen.findByText("Evento publicado")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "Noche de código" })).toBeTruthy();
  });

  it("edits without sending the image again, and keeps the form when saving fails", async () => {
    render(<OwnerEventsContainer initial={[event({ image: "/api/eventos/1/imagen?v=a" })]} today={TODAY} />);
    click("Editar: Noche de código");
    click("Online");
    click("Guardar cambios");
    expect(await screen.findByText("No pudimos guardar. Intentá de nuevo.")).toBeTruthy();
    const sent = vi.mocked(saveEvent).mock.calls[0][0];
    expect(sent).toMatchObject({ id: 1, online: true });
    expect("image" in sent).toBe(false);
    click("Quitar");
    click("Guardar cambios");
    await waitFor(() => expect(saveEvent).toHaveBeenLastCalledWith(expect.objectContaining({ image: null })));
  });

  it("puts the frog on with one tap, and deletes only after confirming", async () => {
    vi.mocked(setHostGoing).mockResolvedValueOnce({ ok: true, events: [event({ hostGoing: true, going: 1 })] });
    vi.mocked(removeEvent).mockResolvedValueOnce({ ok: true, events: [] });
    render(<OwnerEventsContainer initial={[event()]} today={TODAY} />);
    click("Yo voy: Noche de código");
    expect(setHostGoing).toHaveBeenCalledWith(1, true);
    await screen.findByRole("button", { name: "Ya no voy: Noche de código" });
    click("Editar: Noche de código");
    click("Eliminar evento");
    expect(removeEvent).not.toHaveBeenCalled();
    click("Sí, eliminar");
    expect(await screen.findByText("Evento eliminado")).toBeTruthy();
    expect(screen.getByText("Cargá el primer evento")).toBeTruthy();
  });
});
