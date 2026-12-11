// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const load = vi.fn();
const tick = vi.fn();
const complete = vi.fn();
const reopen = vi.fn();
vi.mock("../infrastructure/member-task-actions", () => ({
  loadMyTasks: (...args: unknown[]) => load(...args),
  tickMyTaskStep: (...args: unknown[]) => tick(...args),
  completeMyTask: (...args: unknown[]) => complete(...args),
  reopenMyTask: (...args: unknown[]) => reopen(...args),
}));

import type { TaskView } from "../domain/task";
import { MyTasksContainer } from "./my-tasks-container";

const task = (patch: Partial<TaskView> = {}): TaskView => ({
  id: 7,
  title: "Hablar con 5 personas",
  description: "De tu red, sobre roles de QA",
  wantsDeliverable: true,
  steps: [
    { id: "a", text: "Elegir a quiénes", done: false },
    { id: "b", text: "Escribirles", done: false },
  ],
  deliverable: "",
  doneAt: null,
  createdAt: "2026-12-10T15:00:00.000Z",
  authorEmail: "carla@example.com",
  ...patch,
});
const ok = (tasks: TaskView[]) => ({ ok: true, tasks });
const card = async () => within(await screen.findByRole("article", { name: "Hablar con 5 personas" }));

describe("MyTasksContainer", () => {
  beforeEach(() => {
    load.mockReset();
    tick.mockReset();
    complete.mockReset();
    reopen.mockReset();
  });
  afterEach(cleanup);

  it("says where tasks will appear when the member has none, and reports zero pending", async () => {
    load.mockResolvedValue(ok([]));
    const onPendingChange = vi.fn();
    render(<MyTasksContainer onPendingChange={onPendingChange} />);
    expect(await screen.findByText("Todavía no tenés tareas")).toBeTruthy();
    expect(onPendingChange).toHaveBeenLastCalledWith(0);
  });

  it("lists pending tasks with their checklist and ticks a step", async () => {
    load.mockResolvedValue(ok([task()]));
    tick.mockResolvedValue(ok([task({ steps: [{ id: "a", text: "Elegir a quiénes", done: true }, { id: "b", text: "Escribirles", done: false }] })]));
    render(<MyTasksContainer />);
    expect(await screen.findByRole("heading", { level: 2, name: "Tareas" })).toBeTruthy();
    const c = await card();
    expect(c.getByText("De tu red, sobre roles de QA")).toBeTruthy();
    expect(c.getByText("0 de 2 pasos")).toBeTruthy();
    fireEvent.click(c.getByRole("checkbox", { name: "Elegir a quiénes" }));
    await waitFor(() => expect(tick).toHaveBeenCalledWith(7, "a", true));
    expect((await card()).getByText("1 de 2 pasos")).toBeTruthy();
  });

  it("sends the deliverable and marks the task done", async () => {
    load.mockResolvedValue(ok([task()]));
    complete.mockResolvedValue(ok([task({ doneAt: "2026-12-11T12:00:00.000Z", deliverable: "https://linkedin.com/in/ana" })]));
    render(<MyTasksContainer />);
    const c = await card();
    const send = c.getByRole("button", { name: "Enviar entregable y marcar como hecha" }) as HTMLButtonElement;
    expect(send.disabled).toBe(true);
    fireEvent.change(c.getByLabelText("Tu entregable (un texto o un link)"), { target: { value: "https://linkedin.com/in/ana" } });
    fireEvent.click(send);
    await waitFor(() => expect(complete).toHaveBeenCalledWith(7, "https://linkedin.com/in/ana"));
    expect(await screen.findByText("¡Listo! Tu acompañante ya lo puede ver.")).toBeTruthy();
    expect(screen.queryByRole("article", { name: "Hablar con 5 personas" })).toBeNull();
  });

  it("marks a task without deliverable done, and reopens it from the done list", async () => {
    const plain = task({ wantsDeliverable: false, steps: [] });
    load.mockResolvedValue(ok([plain]));
    complete.mockResolvedValue(ok([{ ...plain, doneAt: "2026-12-11T12:00:00.000Z" }]));
    reopen.mockResolvedValue(ok([plain]));
    render(<MyTasksContainer />);
    fireEvent.click((await card()).getByRole("button", { name: "Marcar como hecha" }));
    await waitFor(() => expect(complete).toHaveBeenCalledWith(7, ""));
    fireEvent.click(await screen.findByRole("button", { name: "Ver tareas hechas (1)" }));
    fireEvent.click(screen.getByRole("button", { name: "Reabrir “Hablar con 5 personas”" }));
    await waitFor(() => expect(reopen).toHaveBeenCalledWith(7));
    expect(await screen.findByRole("article", { name: "Hablar con 5 personas" })).toBeTruthy();
  });

  it("says why when an action fails", async () => {
    load.mockResolvedValue(ok([task()]));
    complete.mockResolvedValue({ ok: false, error: "missing_deliverable" });
    render(<MyTasksContainer />);
    const c = await card();
    fireEvent.change(c.getByLabelText("Tu entregable (un texto o un link)"), { target: { value: "x" } });
    fireEvent.click(c.getByRole("button", { name: "Enviar entregable y marcar como hecha" }));
    expect(await screen.findByText(/Esta tarea pide un entregable/)).toBeTruthy();
  });
});
