// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const get = vi.fn();
const bookFn = vi.fn();
const cancelFn = vi.fn();
const cancelRequestFn = vi.fn();
const payFn = vi.fn();
vi.mock("../infrastructure/booking-actions", () => ({
  getMyBooking: (...args: unknown[]) => get(...args),
  bookSession: (...args: unknown[]) => bookFn(...args),
  cancelMySession: (...args: unknown[]) => cancelFn(...args),
  payMySession: (...args: unknown[]) => payFn(...args),
  cancelMyRequest: (...args: unknown[]) => cancelRequestFn(...args),
}));

import type { MyBooking } from "../application/booking-types";
import { MemberAgendaContainer } from "./member-agenda-container";

const SLOT_A = { start: "2026-12-09T13:00:00.000Z", end: "2026-12-09T14:00:00.000Z" };
const SLOT_B = { start: "2026-12-09T15:00:00.000Z", end: "2026-12-09T16:00:00.000Z" };
const SLOT_C = { start: "2026-12-11T15:00:00.000Z", end: "2026-12-11T16:00:00.000Z" };
const open = (extra: Partial<MyBooking> = {}): MyBooking => ({ mentor: { name: "Carla" }, ready: true, next: null, request: null, slots: [SLOT_A, SLOT_B, SLOT_C], past: [], sessionPrice: null, paidSessions: 0, ...extra });
const TIME = { name: /^\d{2}:\d{2}$/ };
const session = { id: 7, startAt: SLOT_A.start, endAt: SLOT_A.end, meetUrl: "https://meet.google.com/abc", mentorName: "Carla" };
const ok = (booking: MyBooking) => ({ ok: true, booking });
const pending = { id: 9, startAt: SLOT_B.start, endAt: SLOT_B.end, status: "pending" as const, mentorName: "Carla" };

describe("MemberAgendaContainer", () => {
  beforeEach(() => {
    get.mockReset();
    bookFn.mockReset();
    cancelFn.mockReset();
    cancelRequestFn.mockReset();
    payFn.mockReset();
    window.history.replaceState(null, "", "/app?tab=agenda");
  });
  afterEach(cleanup);

  it("shows a loading state, then says the agenda is not enabled when the mentor is not ready", async () => {
    get.mockResolvedValue(ok({ mentor: { name: "Carla" }, ready: false, next: null, request: null, slots: [], past: [], sessionPrice: null, paidSessions: 0 }));
    render(<MemberAgendaContainer />);
    expect(screen.getByText("Cargando…")).toBeTruthy();
    expect(await screen.findByText("Tu mentor/a todavía no habilitó la agenda")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Solicitar" })).toBeNull();
  });

  it("offers the days with room, the times of the chosen day, and Solicitar only after picking a time", async () => {
    get.mockResolvedValue(ok(open()));
    render(<MemberAgendaContainer />);
    const days = within(await screen.findByRole("group", { name: "Días con horarios libres" })).getAllByRole("button");
    expect(days.map((d) => d.getAttribute("aria-label"))).toEqual([expect.stringMatching(/2 horarios$/), expect.stringMatching(/1 horario$/)]);
    expect(days[0].getAttribute("aria-pressed")).toBe("true");
    expect(screen.getAllByRole("button", TIME)).toHaveLength(2);
    expect(screen.getByText(/Horarios en tu zona/)).toBeTruthy();
    expect((screen.getByRole("button", { name: "Solicitar" }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getAllByRole("button", TIME)[1]);
    expect(screen.getAllByRole("button", TIME)[1].getAttribute("aria-pressed")).toBe("true");
    expect((screen.getByRole("button", { name: "Solicitar" }) as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getByText("con Carla")).toBeTruthy();

    // Another day shows its own times and drops the pick.
    fireEvent.click(days[1]);
    expect(screen.getAllByRole("button", TIME)).toHaveLength(1);
    expect((screen.getByRole("button", { name: "Solicitar" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("sends the payment just made, so it counts even if its notice was lost", async () => {
    window.history.replaceState(null, "", "/app?tab=agenda&status=approved&payment_id=123");
    get.mockResolvedValue(ok(open()));
    render(<MemberAgendaContainer />);
    await waitFor(() => expect(get).toHaveBeenCalledWith("123"));
  });

  it("lists past sessions, newest first, under the agenda", async () => {
    const past = [
      { id: 2, startAt: "2026-12-01T14:00:00.000Z", mentorName: "Carla" },
      { id: 1, startAt: "2026-11-10T14:00:00.000Z", mentorName: "Carla" },
    ];
    get.mockResolvedValue(ok(open({ past })));
    render(<MemberAgendaContainer />);
    const section = (await screen.findByRole("heading", { name: /Tus sesiones anteriores/ })).closest("section") as HTMLElement;
    expect(within(section).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      expect.stringMatching(/1 de diciembre/),
      expect.stringMatching(/10 de noviembre/),
    ]);
  });

  it("says the mentor confirms the session when the payment is received", async () => {
    get.mockResolvedValue(ok(open()));
    render(<MemberAgendaContainer />);
    expect(await screen.findByText(/Carla confirma la sesión cuando recibe el pago/)).toBeTruthy();
  });

  it("sends a request for the chosen slot and then shows it waiting for the payment, without a Meet link", async () => {
    get.mockResolvedValue(ok(open()));
    bookFn.mockResolvedValue(ok(open({ request: { ...pending }, slots: [] })));
    render(<MemberAgendaContainer />);
    const times = await screen.findAllByRole("button", TIME);
    fireEvent.click(times[1]);
    fireEvent.click(screen.getByRole("button", { name: "Solicitar" }));
    await waitFor(() => expect(bookFn).toHaveBeenCalledWith(SLOT_B.start));
    expect(await screen.findByText(/Esperando confirmación/)).toBeTruthy();
    expect(screen.getByText(/La sesión se confirma cuando Carla reciba el pago/)).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Unirme a la reunión" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Solicitar" })).toBeNull();
  });

  it("cancels the pending request after a confirmation step and goes back to the slots", async () => {
    get.mockResolvedValue(ok(open({ request: { ...pending }, slots: [] })));
    cancelRequestFn.mockResolvedValue(ok(open()));
    render(<MemberAgendaContainer />);
    fireEvent.click(await screen.findByRole("button", { name: "Cancelar solicitud" }));
    expect(cancelRequestFn).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Sí, cancelar" }));
    await waitFor(() => expect(cancelRequestFn).toHaveBeenCalledWith(9));
    expect((await screen.findAllByRole("button", TIME)).length).toBe(2);
  });

  it("tells the member a declined or unavailable request did not become a session, and offers the slots again", async () => {
    get.mockResolvedValueOnce(ok(open({ request: { ...pending, status: "declined" } })));
    render(<MemberAgendaContainer />);
    expect((await screen.findByRole("status")).textContent).toMatch(/^Carla no confirmó tu solicitud para el .+ Elegí otro horario\.$/);
    expect(screen.getAllByRole("button", TIME)).toHaveLength(2);
    cleanup();

    get.mockResolvedValueOnce(ok(open({ request: { ...pending, status: "unavailable" } })));
    render(<MemberAgendaContainer />);
    expect((await screen.findByRole("status")).textContent).toMatch(/^El horario del .+ ya no está disponible\. Elegí otro\.$/);
  });

  it("shows the confirmed session with its Meet link", async () => {
    get.mockResolvedValue(ok(open({ next: session, slots: [] })));
    render(<MemberAgendaContainer />);
    const link = await screen.findByRole("link", { name: "Unirme a la reunión" });
    expect(link.getAttribute("href")).toBe("https://meet.google.com/abc");
  });

  it("tells the member the slot was taken and refreshes the offer", async () => {
    get.mockResolvedValueOnce(ok(open())).mockResolvedValueOnce(ok(open({ slots: [SLOT_B] })));
    bookFn.mockResolvedValue({ ok: false, error: "slot_taken" });
    render(<MemberAgendaContainer />);
    fireEvent.click((await screen.findAllByRole("button", TIME))[0]);
    fireEvent.click(screen.getByRole("button", { name: "Solicitar" }));
    expect(await screen.findByText("Ese horario se acaba de ocupar, elegí otro.")).toBeTruthy();
    await waitFor(() => expect(screen.getAllByRole("button", TIME)).toHaveLength(1));
    expect(get).toHaveBeenCalledTimes(2);
  });

  it("cancels the session after a confirmation step and goes back to the slots", async () => {
    get.mockResolvedValue(ok(open({ next: session, slots: [] })));
    cancelFn.mockResolvedValue(ok(open()));
    render(<MemberAgendaContainer />);
    fireEvent.click(await screen.findByRole("button", { name: "Cancelar sesión" }));
    expect(cancelFn).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Sí, cancelar" }));
    await waitFor(() => expect(cancelFn).toHaveBeenCalledWith(7));
    expect((await screen.findAllByRole("button", TIME)).length).toBe(2);
  });

  it("shows an error with a retry when the booking cannot be loaded", async () => {
    get.mockResolvedValueOnce({ ok: false, error: "failed" }).mockResolvedValueOnce(ok(open()));
    render(<MemberAgendaContainer />);
    expect((await screen.findByRole("alert")).textContent).toContain("Algo salió mal");
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect((await screen.findAllByRole("button", TIME)).length).toBe(2);
  });

  it("says how soon the next session is", async () => {
    const soon = { ...session, startAt: new Date(Date.now() + 2 * 86_400_000).toISOString() };
    get.mockResolvedValue(ok(open({ next: soon, slots: [] })));
    render(<MemberAgendaContainer />);
    expect(await screen.findByText("En 2 días")).toBeTruthy();
    expect(screen.getByText("Sesión con Carla")).toBeTruthy();
  });

  it("asks for the time before it opens Mercado Pago, and leaves it to pay later when it does not open", async () => {
    get.mockResolvedValue(ok(open({ sessionPrice: 51_000 })));
    bookFn.mockResolvedValue(ok(open({ sessionPrice: 51_000, request: pending, slots: [] })));
    payFn.mockResolvedValue({ ok: false, error: "payment_failed" });
    render(<MemberAgendaContainer />);
    const payButton = () => screen.getByRole("button", { name: "Pagar $51.000" }) as HTMLButtonElement;
    await screen.findByRole("group", { name: "Días con horarios libres" });
    expect(payButton().disabled).toBe(true);
    fireEvent.click(screen.getAllByRole("button", TIME)[0]);
    fireEvent.click(payButton());
    expect((await screen.findByRole("alert")).textContent).toContain("no se cobró nada");
    expect(bookFn).toHaveBeenCalledWith(SLOT_A.start);
    expect(screen.getByText(/Esperando confirmación/)).toBeTruthy();

    fireEvent.click(payButton());
    await waitFor(() => expect(payFn).toHaveBeenCalledTimes(2));
    expect(bookFn).toHaveBeenCalledTimes(1);
  });

  it("can ask for the time without Mercado Pago", async () => {
    get.mockResolvedValue(ok(open({ sessionPrice: 51_000 })));
    bookFn.mockResolvedValue(ok(open({ sessionPrice: 51_000, request: pending, slots: [] })));
    render(<MemberAgendaContainer />);
    fireEvent.click((await screen.findAllByRole("button", TIME))[0]);
    fireEvent.click(screen.getByRole("button", { name: "Pagar de otra forma" }));
    await screen.findByText(/Esperando confirmación/);
    expect(payFn).not.toHaveBeenCalled();
  });

  it("books with a session already paid, without asking for money again", async () => {
    get.mockResolvedValue(ok(open({ sessionPrice: 51_000, paidSessions: 1 })));
    bookFn.mockResolvedValue(ok(open({ next: session, slots: [] })));
    render(<MemberAgendaContainer />);
    fireEvent.click((await screen.findAllByRole("button", TIME))[0]);
    expect(screen.queryByRole("button", { name: /Pagar/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Confirmar sesión" }));
    await waitFor(() => expect(bookFn).toHaveBeenCalledWith(SLOT_A.start));
  });

  it("back from paying, waits for the confirmation without offering to pay twice", async () => {
    window.history.replaceState(null, "", "/app?tab=agenda&status=approved&payment_id=1");
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      get.mockResolvedValueOnce(ok(open({ sessionPrice: 51_000, request: pending, slots: [] })));
      get.mockResolvedValue(ok(open({ sessionPrice: 51_000, next: session, slots: [] })));
      render(<MemberAgendaContainer />);
      await screen.findByText(/Ya recibimos tu pago/);
      expect(screen.queryByRole("button", { name: /Pagar/ })).toBeNull();
      expect(window.location.search).toBe("?tab=agenda");
      await vi.advanceTimersByTimeAsync(4_500);
      expect(await screen.findByRole("link", { name: /Unirme a la reunión/ })).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });
});
