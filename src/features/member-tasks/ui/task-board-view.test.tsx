// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { TaskBoardView } from "./task-board-view";

afterEach(cleanup);

describe("TaskBoardView", () => {
  it("lists each member with their tasks and a direct way to give them one", () => {
    render(
      <TaskBoardView
        members={[
          { id: "ana", name: "Ana Pérez", email: "ana@example.com", pending: 2, done: 1 },
          { id: "beto", name: "", email: "beto@example.com", pending: 0, done: 0 },
        ]}
      />,
    );
    const ana = within(screen.getByRole("listitem", { name: "Ana Pérez" }));
    expect(ana.getByText("2 pendientes · 1 hecha")).toBeTruthy();
    expect(ana.getByRole("link", { name: "Darle una tarea a Ana Pérez" }).getAttribute("href")).toBe("/app/admin/usuarios/ana?nueva-tarea=1#tareas");
    expect(ana.getByRole("link", { name: "Ver las tareas de Ana Pérez" }).getAttribute("href")).toBe("/app/admin/usuarios/ana#tareas");
    const beto = within(screen.getByRole("listitem", { name: "beto@example.com" }));
    expect(beto.getByText("Sin tareas")).toBeTruthy();
    expect(beto.queryByRole("link", { name: /Ver las tareas/ })).toBeNull();
  });

  it("says when the companion has no members yet", () => {
    render(<TaskBoardView members={[]} />);
    expect(screen.getByText("Todavía no tenés miembros asignados")).toBeTruthy();
  });
});
