// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const create = vi.fn();
const update = vi.fn();
const remove = vi.fn();
vi.mock("../infrastructure/staff-task-actions", () => ({
  createMemberTask: (...args: unknown[]) => create(...args),
  updateMemberTask: (...args: unknown[]) => update(...args),
  deleteMemberTask: (...args: unknown[]) => remove(...args),
}));

import type { TaskView } from "../domain/task";
import { StaffTasksContainer } from "./staff-tasks-container";

const task = (patch: Partial<TaskView> = {}): TaskView => ({
  id: 7,
  title: "Hablar con 5 personas",
  description: "De tu red, sobre roles de QA",
  wantsDeliverable: true,
  steps: [
    { id: "a", text: "Elegir a quiénes", done: true },
    { id: "b", text: "Escribirles", done: false },
  ],
  deliverable: "",
  doneAt: null,
  createdAt: "2026-12-10T15:00:00.000Z",
  authorEmail: "carla@example.com",
  ...patch,
});

const card = () => within(screen.getByRole("article", { name: "Hablar con 5 personas" }));

describe("StaffTasksContainer", () => {
  beforeEach(() => {
    create.mockReset();
    update.mockReset();
    remove.mockReset();
  });
  afterEach(cleanup);

  it("shows each task with the member's ticks, read-only, and the deliverable state", () => {
    render(<StaffTasksContainer memberId="ana" memberName="Ana" initialTasks={[task()]} />);
    expect(screen.getByRole("heading", { level: 2, name: "Tareas" })).toBeTruthy();
    expect(card().getByText("1 de 2 pasos")).toBeTruthy();
    expect(card().getByText("Ana hizo este paso")).toBeTruthy();
    expect(card().queryByRole("checkbox")).toBeNull();
    expect(card().getByText("Pendiente")).toBeTruthy();
    expect(card().getByText("Ana todavía no envió el entregable.")).toBeTruthy();
  });

  it("shows a done task with what the member delivered, as a link when it is one", () => {
    render(
      <StaffTasksContainer memberId="ana" memberName="Ana" initialTasks={[task({ doneAt: "2026-12-11T12:00:00.000Z", deliverable: "https://linkedin.com/in/ana" })]} />,
    );
    expect(card().getByText(/Hecha el 11\/12/)).toBeTruthy();
    expect(card().getByRole("link", { name: "https://linkedin.com/in/ana" }).getAttribute("href")).toBe("https://linkedin.com/in/ana");
  });

  it("opens the new-task form right away when coming from the Tareas list", () => {
    render(<StaffTasksContainer memberId="ana" memberName="Ana" initialTasks={[]} startNew />);
    expect(screen.getByLabelText("Título")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Crear tarea" })).toBeTruthy();
  });

  it("creates a task with its checklist", async () => {
    create.mockResolvedValue({ ok: true, tasks: [task()] });
    render(<StaffTasksContainer memberId="ana" memberName="Ana" initialTasks={[]} />);
    expect(screen.getByText("Ana no tiene tareas todavía.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Nueva tarea para Ana" }));
    fireEvent.change(screen.getByLabelText("Título"), { target: { value: "Hablar con 5 personas" } });
    fireEvent.change(screen.getByLabelText("Descripción"), { target: { value: "De tu red" } });
    fireEvent.click(screen.getByLabelText(/Pide un entregable/));
    fireEvent.click(screen.getByRole("button", { name: "Agregar paso al checklist" }));
    fireEvent.change(screen.getByLabelText("Paso 1"), { target: { value: "Elegir a quiénes" } });
    fireEvent.click(screen.getByRole("button", { name: "Crear tarea" }));
    await waitFor(() =>
      expect(create).toHaveBeenCalledWith("ana", { title: "Hablar con 5 personas", description: "De tu red", wantsDeliverable: true, steps: [{ text: "Elegir a quiénes" }] }),
    );
    expect(await screen.findByRole("article", { name: "Hablar con 5 personas" })).toBeTruthy();
    expect(screen.queryByLabelText("Título")).toBeNull();
  });

  it("edits a task sending the ids of the steps that stay", async () => {
    update.mockResolvedValue({ ok: true, tasks: [task({ title: "Hablar con 3 personas" })] });
    render(<StaffTasksContainer memberId="ana" memberName="Ana" initialTasks={[task()]} />);
    fireEvent.click(card().getByRole("button", { name: "Editar tarea" }));
    fireEvent.change(screen.getByLabelText("Título"), { target: { value: "Hablar con 3 personas" } });
    fireEvent.click(screen.getByRole("button", { name: "Quitar el paso 2" }));
    fireEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith(7, {
        title: "Hablar con 3 personas",
        description: "De tu red, sobre roles de QA",
        wantsDeliverable: true,
        steps: [{ id: "a", text: "Elegir a quiénes" }],
      }),
    );
  });

  it("asks before deleting and shows the error when saving fails", async () => {
    remove.mockResolvedValue({ ok: true, tasks: [] });
    create.mockResolvedValue({ ok: false, error: "invalid_title" });
    render(<StaffTasksContainer memberId="ana" memberName="Ana" initialTasks={[task()]} />);
    fireEvent.click(card().getByRole("button", { name: "Borrar tarea" }));
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(card().getByRole("button", { name: "Sí, borrar la tarea" }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith(7));
    expect(await screen.findByText("Ana no tiene tareas todavía.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Nueva tarea para Ana" }));
    fireEvent.change(screen.getByLabelText("Título"), { target: { value: "x" } });
    fireEvent.click(screen.getByRole("button", { name: "Crear tarea" }));
    expect(await screen.findByText(/Poné un título/)).toBeTruthy();
  });
});
