// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
const cancelSession = vi.fn();
const saveAvailability = vi.fn();
const confirmSessionRequest = vi.fn();
const declineSessionRequest = vi.fn();
vi.mock("../infrastructure/agenda-actions", () => ({
  cancelSession: (...args: unknown[]) => cancelSession(...args),
  saveAvailability: (...args: unknown[]) => saveAvailability(...args),
  confirmSessionRequest: (...args: unknown[]) => confirmSessionRequest(...args),
  declineSessionRequest: (...args: unknown[]) => declineSessionRequest(...args),
}));

import type { StaffSession } from "../application/booking-types";
import { emptyAvailability } from "../domain/availability";
import type { MemberSummary } from "@/features/admin-metrics/domain/overview";
import { calendarWeeks } from "../domain/calendar-days";
import { AgendaCalendar } from "./agenda-calendar";
import { AvailabilityFormContainer } from "./availability-form-container";
import { hoursSummary } from "./availability-form-view";
import { OfferSessionList } from "./offer-session-list";
import { ConnectionRow } from "./connection-row";
import { RequestsContainer } from "./requests-container";
import { SessionsContainer } from "./sessions-container";

afterEach(cleanup);
beforeEach(() => {
  refresh.mockReset();
  cancelSession.mockReset();
  saveAvailability.mockReset();
  confirmSessionRequest.mockReset();
  declineSessionRequest.mockReset();
});

describe("ConnectionRow", () => {
  it("offers to connect when there is no connection", () => {
    render(<ConnectionRow status={null} outcome={null} />);
    expect(screen.getByRole("link", { name: "Conectar Google Calendar" }).getAttribute("href")).toBe("/api/calendar/connect");
    expect(screen.queryByRole("button", { name: "Desconectar" })).toBeNull();
  });

  it("shows the account and a POST form to disconnect when connected", () => {
    render(<ConnectionRow status={{ googleEmail: "ana@gmail.com" }} outcome="connected" />);
    expect(screen.getByText("Conectado como ana@gmail.com")).toBeTruthy();
    const form = screen.getByRole("button", { name: "Desconectar" }).closest("form");
    expect(form?.getAttribute("method")?.toLowerCase()).toBe("post");
    expect(form?.getAttribute("action")).toBe("/api/calendar/disconnect");
    expect(screen.getByText("Listo, conectamos tu Google Calendar.")).toBeTruthy();
  });

  it("explains a missing permission, and ignores unknown outcomes", () => {
    const { rerender } = render(<ConnectionRow status={null} outcome="missing_scope" />);
    expect(screen.getByText(/tildá los dos permisos de calendario/)).toBeTruthy();
    rerender(<ConnectionRow status={null} outcome="<script>" />);
    expect(screen.queryByRole("status")).toBeNull();
  });
});

const session = (id: number, extra: Partial<StaffSession> = {}): StaffSession => ({
  id,
  startAt: "2026-12-09T13:00:00.000Z",
  endAt: "2026-12-09T14:00:00.000Z",
  meetUrl: "https://meet.google.com/abc",
  member: { id: "u-1", name: "Ana Pérez", email: "ana@example.com" },
  recruiter: { id: "r-1", name: "Carla", email: "carla@example.com" },
  ...extra,
});

describe("RequestsContainer", () => {
  const request = { id: 3, startAt: "2026-12-09T13:00:00.000Z", endAt: "2026-12-09T14:00:00.000Z", member: session(0).member, recruiter: session(0).recruiter };

  it("renders nothing without pending requests", () => {
    const { container } = render(<RequestsContainer requests={[]} showRecruiter={false} timeZone="UTC" />);
    expect(container.innerHTML).toBe("");
  });

  it("lists each request with the member, and confirms the payment, then refreshes", async () => {
    confirmSessionRequest.mockResolvedValue({ ok: true });
    render(<RequestsContainer requests={[request]} showRecruiter timeZone="UTC" />);
    expect(screen.getByRole("heading", { name: /Solicitudes por confirmar/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ana Pérez" })).toBeTruthy();
    expect(screen.getByText("con Carla")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Confirmar pago" }));
    await waitFor(() => expect(confirmSessionRequest).toHaveBeenCalledWith(3));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("rejects a request", async () => {
    declineSessionRequest.mockResolvedValue({ ok: true });
    render(<RequestsContainer requests={[request]} showRecruiter={false} timeZone="UTC" />);
    fireEvent.click(screen.getByRole("button", { name: "Rechazar" }));
    await waitFor(() => expect(declineSessionRequest).toHaveBeenCalledWith(3));
    expect(confirmSessionRequest).not.toHaveBeenCalled();
  });

  it("says when the time is no longer free, and refreshes so the closed request leaves the list", async () => {
    confirmSessionRequest.mockResolvedValue({ ok: false, error: "slot_taken" });
    render(<RequestsContainer requests={[request]} showRecruiter={false} timeZone="UTC" />);
    fireEvent.click(screen.getByRole("button", { name: "Confirmar pago" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Ese horario ya no está libre en tu Google Calendar. La solicitud quedó como no disponible.");
    expect(refresh).toHaveBeenCalled();
  });
});

describe("SessionsContainer", () => {
  it("lists each session with the date in the given zone, the member, the Meet link and Cancelar", () => {
    render(<SessionsContainer sessions={[session(1)]} showRecruiter={false} timeZone="America/Argentina/Buenos_Aires" disconnectedNames={[]} />);
    const item = screen.getByRole("listitem");
    expect(within(item).getByText(/10:00/)).toBeTruthy();
    expect(within(item).getByRole("link", { name: "Ana Pérez" }).getAttribute("href")).toBe("/app/admin/usuarios/u-1");
    expect(within(item).getByRole("link", { name: "Meet" }).getAttribute("href")).toBe("https://meet.google.com/abc");
    expect(within(item).queryByText("Carla")).toBeNull();
  });

  it("shows the recruiter to owners, an empty line, and who could not be checked", () => {
    const { rerender } = render(<SessionsContainer sessions={[session(1)]} showRecruiter timeZone="UTC" disconnectedNames={["Carla"]} />);
    expect(screen.getByText("con Carla")).toBeTruthy();
    expect(screen.getByText(/Carla desconectó su calendario/)).toBeTruthy();
    rerender(<SessionsContainer sessions={[]} showRecruiter timeZone="UTC" disconnectedNames={[]} />);
    expect(screen.getByText("No hay sesiones próximas.")).toBeTruthy();
  });

  it("cancels after a confirmation step and refreshes the page", async () => {
    cancelSession.mockResolvedValue({ ok: true });
    render(<SessionsContainer sessions={[session(5)]} showRecruiter={false} timeZone="UTC" disconnectedNames={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(cancelSession).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Sí, cancelar" }));
    await waitFor(() => expect(cancelSession).toHaveBeenCalledWith(5));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("shows an error and keeps the session when cancelling fails", async () => {
    cancelSession.mockResolvedValue({ ok: false, error: "calendar_error" });
    render(<SessionsContainer sessions={[session(5)]} showRecruiter={false} timeZone="UTC" disconnectedNames={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    fireEvent.click(screen.getByRole("button", { name: "Sí, cancelar" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Google Calendar");
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("AvailabilityFormContainer", () => {
  it("adds and removes ranges in the dialog, saves the week, closes and sums it up on the card", async () => {
    saveAvailability.mockImplementation(async (value) => ({ ok: true, availability: value }));
    render(<AvailabilityFormContainer initial={emptyAvailability()} />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cargar horarios" }));
    expect(screen.getByRole("dialog", { name: "Tus horarios" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Agregar horario el lunes" }));
    fireEvent.change(screen.getByLabelText("Lunes, desde 1"), { target: { value: "09:00" } });
    fireEvent.change(screen.getByLabelText("Lunes, hasta 1"), { target: { value: "13:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Agregar horario el martes" }));
    fireEvent.click(screen.getByRole("button", { name: "Quitar horario 1 del martes" }));
    expect(screen.queryByLabelText("Martes, desde 1")).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: "60 min" }));
    expect(screen.getByRole("radio", { name: "60 min" }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("radio", { name: "45 min" }).getAttribute("aria-checked")).toBe("false");
    fireEvent.change(screen.getByLabelText("Zona horaria"), { target: { value: "America/Santiago" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar horarios" }));
    await waitFor(() => expect(saveAvailability).toHaveBeenCalledTimes(1));
    const sent = saveAvailability.mock.calls[0][0];
    expect(sent).toMatchObject({ timezone: "America/Santiago", slotMinutes: 60 });
    expect(sent.weekly[1]).toEqual([{ start: "09:00", end: "13:00" }]);
    expect(sent.weekly[2]).toEqual([]);
    expect(await screen.findByText("Horarios guardados.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Guardar horarios" })).toBeNull();
    expect(screen.getByText("lun · sesiones de 60 min")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Editar" })).toBeTruthy();
  });

  it("discards the edits when the dialog is closed without saving", () => {
    const initial = { ...emptyAvailability(), weekly: { ...emptyAvailability().weekly, 1: [{ start: "10:00", end: "12:00" }] } };
    render(<AvailabilityFormContainer initial={initial} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar" }));
    fireEvent.click(screen.getByRole("button", { name: "Agregar horario el jueves" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("lun · sesiones de 45 min")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Editar" }));
    expect(screen.queryByLabelText("Jueves, desde 1")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(saveAvailability).not.toHaveBeenCalled();
  });

  it("shows the validation error next to the form and keeps the edits", async () => {
    saveAvailability.mockResolvedValue({ ok: false, error: "invalid_range" });
    render(<AvailabilityFormContainer initial={emptyAvailability()} />);
    fireEvent.click(screen.getByRole("button", { name: "Cargar horarios" }));
    fireEvent.click(screen.getByRole("button", { name: "Agregar horario el lunes" }));
    fireEvent.click(screen.getByRole("button", { name: "Guardar horarios" }));
    expect((await screen.findByRole("alert")).textContent).toContain("hora de inicio");
    expect(screen.getByLabelText("Lunes, desde 1")).toBeTruthy();
  });

  it("lists the saved zone even when it is not one of the common ones", () => {
    render(<AvailabilityFormContainer initial={{ ...emptyAvailability(), timezone: "Asia/Tokyo" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Cargar horarios" }));
    expect((screen.getByLabelText("Zona horaria") as HTMLSelectElement).value).toBe("Asia/Tokyo");
  });
});

describe("SessionsContainer day groups", () => {
  it("heads each day with Hoy, Mañana or its date, in the given zone", () => {
    const sessions = [
      session(1, { startAt: "2026-12-08T20:00:00.000Z" }),
      session(2, { startAt: "2026-12-09T13:00:00.000Z" }),
      session(3, { startAt: "2026-12-10T14:00:00.000Z" }),
    ];
    render(
      <SessionsContainer sessions={sessions} showRecruiter={false} timeZone="America/Argentina/Buenos_Aires" nowIso="2026-12-08T13:00:00.000Z" disconnectedNames={[]} />,
    );
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Hoy", "Mañana", "jueves 10 de diciembre"]);
  });
});

describe("AgendaCalendar", () => {
  const AR = "America/Argentina/Buenos_Aires";
  const weekly = { ...emptyAvailability().weekly, 3: [{ start: "10:00", end: "13:00" }] };

  it("places each session on its day in the recruiter's zone, with the open hours and today marked", () => {
    // 01:30 UTC on the 10th is 22:30 on Wednesday the 9th in Buenos Aires.
    const late = session(7, { startAt: "2026-12-10T01:30:00.000Z", member: { id: "u-2", name: "Martín Gómez", email: "m@example.com" } });
    render(
      <AgendaCalendar weeks={calendarWeeks(new Date("2026-12-08T13:00:00Z"), AR, 14)} sessions={[late]} weekly={weekly} timeZone={AR} showRecruiter={false} />,
    );
    const ninth = screen.getByRole("gridcell", { name: "9 dic, 1 sesión" });
    expect(within(ninth).getByRole("link").getAttribute("href")).toBe("/app/admin/usuarios/u-2");
    expect(within(ninth).getByText("22:30")).toBeTruthy();
    expect(within(ninth).getByText("Martín")).toBeTruthy();
    expect(within(ninth).getByText("10–13")).toBeTruthy();
    expect(screen.getByRole("gridcell", { name: "8 dic" }).getAttribute("aria-current")).toBe("date");
    // The 23rd is a Wednesday beyond the booking window, so it shows no open hours.
    expect(within(screen.getByRole("gridcell", { name: "23 dic" })).queryByText("10–13")).toBeNull();
  });
});

const member = (id: string, health: MemberSummary["health"] = "on_track"): MemberSummary =>
  ({ id, name: `Miembro ${id}`, email: `${id}@example.com`, health, reason: health === "inactive" ? "inactive" : null, daysInactive: 20 }) as MemberSummary;

describe("OfferSessionList", () => {
  it("links each member with how long since their last session and why they fall behind", () => {
    render(<OfferSessionList suggestions={[{ member: member("a", "inactive"), daysSinceSession: null }, { member: member("b"), daysSinceSession: 35 }]} />);
    expect(screen.getByRole("link", { name: /Miembro a/ }).getAttribute("href")).toBe("/app/admin/usuarios/a");
    expect(screen.getByText("Nunca tuvo una sesión")).toBeTruthy();
    expect(screen.getByText(/Última sesión hace 5 semanas/)).toBeTruthy();
  });

  it("folds members past the first five, and says so when nobody is due", () => {
    const many = Array.from({ length: 7 }, (_, i) => ({ member: member(`m${i}`), daysSinceSession: null }));
    const { rerender } = render(<OfferSessionList suggestions={many} />);
    expect(screen.getByText("2 más")).toBeTruthy();
    rerender(<OfferSessionList suggestions={[]} />);
    expect(screen.getByText("Todos tienen una sesión agendada o reciente.")).toBeTruthy();
  });
});

describe("hoursSummary", () => {
  it("names the open days and the session length, or nudges when nothing is open", () => {
    expect(hoursSummary(emptyAvailability())).toBe("Sin horarios: nadie puede reservar todavía.");
    const a = { ...emptyAvailability(), weekly: { ...emptyAvailability().weekly, 1: [{ start: "10:00", end: "12:00" }], 4: [{ start: "15:00", end: "18:00" }] } };
    expect(hoursSummary(a)).toBe("lun, jue · sesiones de 45 min");
  });
});
