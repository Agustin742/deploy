// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const add = vi.fn();
const remove = vi.fn();
vi.mock("../infrastructure/note-actions", () => ({
  addMemberNote: (...args: unknown[]) => add(...args),
  deleteMemberNote: (...args: unknown[]) => remove(...args),
}));

import type { NoteView } from "../domain/note";
import { MemberNotesContainer } from "./member-notes-container";

const note = (id: number, extra: Partial<NoteView> = {}): NoteView => ({
  id,
  kind: "note",
  body: `Nota ${id}`,
  authorEmail: "carla@example.com",
  authorName: "Carla",
  createdAt: "2026-12-08T13:30:00.000Z",
  canDelete: true,
  ...extra,
});

describe("MemberNotesContainer", () => {
  beforeEach(() => {
    add.mockReset();
    remove.mockReset();
  });
  afterEach(cleanup);

  it("starts as one line with a summary, and opens to add a note", () => {
    render(<MemberNotesContainer memberId="ana" initialNotes={[]} />);
    expect(screen.getByText("Sin notas todavía")).toBeTruthy();
    expect(screen.queryByLabelText("Nueva nota")).toBeNull();
    expect(screen.queryByRole("button", { name: "Ver notas" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Agregar nota" }));
    expect(document.activeElement).toBe(screen.getByLabelText("Nueva nota"));
    expect(screen.getByText(/nunca las ve/)).toBeTruthy();
    expect(screen.getByText("Todavía no hay notas")).toBeTruthy();
  });

  it("summarizes the notes and the last contact, and toggles the list", () => {
    render(
      <MemberNotesContainer
        memberId="ana"
        initialNotes={[note(2), note(1, { kind: "contact", createdAt: "2026-12-05T13:30:00.000Z" })]}
      />,
    );
    expect(screen.getByText("2 notas · último contacto 05/12/26")).toBeTruthy();
    expect(screen.queryByText("Nota 2")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ver notas" }));
    expect(screen.getByText("Nota 2")).toBeTruthy();
    expect(document.activeElement).not.toBe(screen.getByLabelText("Nueva nota"));
    fireEvent.click(screen.getByRole("button", { name: "Ocultar" }));
    expect(screen.queryByText("Nota 2")).toBeNull();
  });

  it("marks a request for help the member sent, under the member's name", () => {
    const help = note(3, {
      kind: "help",
      body: "Pidió ayuda con la prueba técnica de Globant (Frontend Dev).",
      authorEmail: "ana@example.com",
      authorName: "Ana",
      canDelete: false,
    });
    render(<MemberNotesContainer memberId="ana" initialNotes={[help]} />);
    fireEvent.click(screen.getByRole("button", { name: "Ver notas" }));
    const item = screen.getByText(/prueba técnica de Globant/).closest("li")!;
    expect(within(item).getByText("Pidió ayuda")).toBeTruthy();
    expect(within(item).getByText(/^Ana · /)).toBeTruthy();
    expect(within(item).queryByRole("button", { name: /Borrar/ })).toBeNull();
  });

  it("saves a note marked as a contact and shows the list returned by the server", async () => {
    add.mockResolvedValue({ ok: true, notes: [note(2, { kind: "contact", body: "Le escribí" })] });
    render(<MemberNotesContainer memberId="ana" initialNotes={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Agregar nota" }));
    fireEvent.change(screen.getByLabelText("Nueva nota"), { target: { value: "Le escribí" } });
    fireEvent.click(screen.getByLabelText("Lo contacté"));
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(screen.getByText("Le escribí")).toBeTruthy());
    expect(add).toHaveBeenCalledWith("ana", "Le escribí", "contact");
    const item = screen.getByText("Le escribí").closest("li")!;
    expect(within(item).getByText("Contacto")).toBeTruthy();
    expect(within(item).getByText(/Carla/)).toBeTruthy();
    expect((screen.getByLabelText("Nueva nota") as HTMLTextAreaElement).value).toBe("");
    expect((screen.getByLabelText("Lo contacté") as HTMLInputElement).checked).toBe(false);
  });

  it("does not send an empty plain note", () => {
    render(<MemberNotesContainer memberId="ana" initialNotes={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Agregar nota" }));
    expect((screen.getByRole("button", { name: "Guardar" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByLabelText("Lo contacté"));
    expect((screen.getByRole("button", { name: "Guardar" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("offers delete only on notes the viewer may delete, and shows server errors", async () => {
    remove.mockResolvedValue({ ok: false, error: "forbidden" });
    render(
      <MemberNotesContainer memberId="ana" initialNotes={[note(1), note(2, { canDelete: false, authorName: null, authorEmail: "owner@example.com" })]} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Ver notas" }));
    const mine = screen.getByText("Nota 1").closest("li")!;
    const theirs = screen.getByText("Nota 2").closest("li")!;
    expect(within(theirs).queryByRole("button", { name: /Borrar/ })).toBeNull();
    expect(within(theirs).getByText(/owner@example.com/)).toBeTruthy();
    fireEvent.click(within(mine).getByRole("button", { name: /Borrar/ }));
    await waitFor(() => expect(screen.getByText("No tenés permiso para hacer eso.")).toBeTruthy());
    expect(remove).toHaveBeenCalledWith(1);
  });
});
