// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
const cancelSession = vi.fn();
const saveAvailability = vi.fn();
vi.mock("../infrastructure/agenda-actions", () => ({
  cancelSession: (...args: unknown[]) => cancelSession(...args),
  saveAvailability: (...args: unknown[]) => saveAvailability(...args),
}));

import type { StaffSession } from "../application/booking-types";
import { emptyAvailability } from "../domain/availability";
import { AvailabilityFormContainer } from "./availability-form-container";
import { ConnectionRow } from "./connection-row";
import { SessionsContainer } from "./sessions-container";

afterEach(cleanup);
beforeEach(() => {
  refresh.mockReset();
  cancelSession.mockReset();
  saveAvailability.mockReset();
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
    expect(screen.getByText("Carla")).toBeTruthy();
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
  it("adds and removes ranges and saves the week with the chosen zone and length", async () => {
    saveAvailability.mockImplementation(async (value) => ({ ok: true, availability: value }));
    render(<AvailabilityFormContainer initial={emptyAvailability()} />);
    fireEvent.click(screen.getByRole("button", { name: "Agregar horario el lunes" }));
    fireEvent.change(screen.getByLabelText("Lunes, desde 1"), { target: { value: "09:00" } });
    fireEvent.change(screen.getByLabelText("Lunes, hasta 1"), { target: { value: "13:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Agregar horario el martes" }));
    fireEvent.click(screen.getByRole("button", { name: "Quitar horario 1 del martes" }));
    expect(screen.queryByLabelText("Martes, desde 1")).toBeNull();
    fireEvent.change(screen.getByLabelText("Duración de cada sesión"), { target: { value: "60" } });
    fireEvent.change(screen.getByLabelText("Zona horaria"), { target: { value: "America/Santiago" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar horarios" }));
    await waitFor(() => expect(saveAvailability).toHaveBeenCalledTimes(1));
    const sent = saveAvailability.mock.calls[0][0];
    expect(sent).toMatchObject({ timezone: "America/Santiago", slotMinutes: 60 });
    expect(sent.weekly[1]).toEqual([{ start: "09:00", end: "13:00" }]);
    expect(sent.weekly[2]).toEqual([]);
    expect(await screen.findByText("Horarios guardados.")).toBeTruthy();
  });

  it("shows the validation error next to the form and keeps the edits", async () => {
    saveAvailability.mockResolvedValue({ ok: false, error: "invalid_range" });
    render(<AvailabilityFormContainer initial={emptyAvailability()} />);
    fireEvent.click(screen.getByRole("button", { name: "Agregar horario el lunes" }));
    fireEvent.click(screen.getByRole("button", { name: "Guardar horarios" }));
    expect((await screen.findByRole("alert")).textContent).toContain("hora de inicio");
    expect(screen.getByLabelText("Lunes, desde 1")).toBeTruthy();
  });

  it("lists the saved zone even when it is not one of the common ones", () => {
    render(<AvailabilityFormContainer initial={{ ...emptyAvailability(), timezone: "Asia/Tokyo" }} />);
    expect((screen.getByLabelText("Zona horaria") as HTMLSelectElement).value).toBe("Asia/Tokyo");
  });
});
