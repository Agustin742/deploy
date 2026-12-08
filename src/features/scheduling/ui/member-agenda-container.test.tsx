// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const get = vi.fn();
const bookFn = vi.fn();
const cancelFn = vi.fn();
vi.mock("../infrastructure/booking-actions", () => ({
  getMyBooking: (...args: unknown[]) => get(...args),
  bookSession: (...args: unknown[]) => bookFn(...args),
  cancelMySession: (...args: unknown[]) => cancelFn(...args),
}));

import type { MyBooking } from "../application/booking-types";
import { MemberAgendaContainer } from "./member-agenda-container";

const SLOT_A = { start: "2026-12-09T13:00:00.000Z", end: "2026-12-09T14:00:00.000Z" };
const SLOT_B = { start: "2026-12-09T15:00:00.000Z", end: "2026-12-09T16:00:00.000Z" };
const SLOT_C = { start: "2026-12-11T15:00:00.000Z", end: "2026-12-11T16:00:00.000Z" };
const open = (extra: Partial<MyBooking> = {}): MyBooking => ({ mentor: { name: "Carla" }, ready: true, next: null, slots: [SLOT_A, SLOT_B, SLOT_C], ...extra });
const session = { id: 7, startAt: SLOT_A.start, endAt: SLOT_A.end, meetUrl: "https://meet.google.com/abc", mentorName: "Carla" };
const ok = (booking: MyBooking) => ({ ok: true, booking });

describe("MemberAgendaContainer", () => {
  beforeEach(() => {
    get.mockReset();
    bookFn.mockReset();
    cancelFn.mockReset();
  });
  afterEach(cleanup);

  it("shows a loading state, then says the agenda is not enabled when the mentor is not ready", async () => {
    get.mockResolvedValue(ok({ mentor: { name: "Carla" }, ready: false, next: null, slots: [] }));
    render(<MemberAgendaContainer />);
    expect(screen.getByText("Cargando…")).toBeTruthy();
    expect(await screen.findByText("Tu mentor/a todavía no habilitó la agenda.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Confirmar" })).toBeNull();
  });

  it("offers the slots grouped by day, and Confirmar stays disabled until one is chosen", async () => {
    get.mockResolvedValue(ok(open()));
    render(<MemberAgendaContainer />);
    const times = await screen.findAllByRole("button", { name: /^\d{2}:\d{2}$/ });
    expect(times).toHaveLength(3);
    expect(screen.getAllByRole("heading", { level: 4 })).toHaveLength(2);
    expect(screen.getByText(/Horarios en tu zona/)).toBeTruthy();
    expect((screen.getByRole("button", { name: "Confirmar" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(times[1]);
    expect(times[1].getAttribute("aria-pressed")).toBe("true");
    expect((screen.getByRole("button", { name: "Confirmar" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("books the chosen slot and then shows the session with its Meet link", async () => {
    get.mockResolvedValue(ok(open()));
    bookFn.mockResolvedValue(ok(open({ next: session, slots: [] })));
    render(<MemberAgendaContainer />);
    const times = await screen.findAllByRole("button", { name: /^\d{2}:\d{2}$/ });
    fireEvent.click(times[1]);
    fireEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    await waitFor(() => expect(bookFn).toHaveBeenCalledWith(SLOT_B.start));
    const link = await screen.findByRole("link", { name: "Unirme a la reunión" });
    expect(link.getAttribute("href")).toBe("https://meet.google.com/abc");
    expect(screen.queryByRole("button", { name: "Confirmar" })).toBeNull();
  });

  it("tells the member the slot was taken and refreshes the offer", async () => {
    get.mockResolvedValueOnce(ok(open())).mockResolvedValueOnce(ok(open({ slots: [SLOT_B] })));
    bookFn.mockResolvedValue({ ok: false, error: "slot_taken" });
    render(<MemberAgendaContainer />);
    fireEvent.click((await screen.findAllByRole("button", { name: /^\d{2}:\d{2}$/ }))[0]);
    fireEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    expect(await screen.findByText("Ese horario se acaba de ocupar, elegí otro.")).toBeTruthy();
    await waitFor(() => expect(screen.getAllByRole("button", { name: /^\d{2}:\d{2}$/ })).toHaveLength(1));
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
    expect((await screen.findAllByRole("button", { name: /^\d{2}:\d{2}$/ })).length).toBe(3);
  });

  it("shows an error with a retry when the booking cannot be loaded", async () => {
    get.mockResolvedValueOnce({ ok: false, error: "failed" }).mockResolvedValueOnce(ok(open()));
    render(<MemberAgendaContainer />);
    expect((await screen.findByRole("alert")).textContent).toContain("Algo salió mal");
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect((await screen.findAllByRole("button", { name: /^\d{2}:\d{2}$/ })).length).toBe(3);
  });
});
