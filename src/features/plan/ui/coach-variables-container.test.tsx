// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const add = vi.fn();
const remove = vi.fn();
vi.mock("../infrastructure/coach-variable-actions", () => ({
  addCoachVariable: (...args: unknown[]) => add(...args),
  removeCoachVariable: (...args: unknown[]) => remove(...args),
}));

import { CoachVariablesContainer } from "./coach-variables-container";

const yours = () => within(screen.getByRole("list", { name: "Tus variables" }));

describe("CoachVariablesContainer", () => {
  beforeEach(() => {
    add.mockReset();
    remove.mockReset();
  });
  afterEach(cleanup);

  it("shows the base variables everyone has and explains who sees the companion's own", () => {
    render(<CoachVariablesContainer initialVariables={[]} />);
    const base = within(screen.getByRole("list", { name: "Variables base" }));
    expect(base.getByText("Networking estratégico")).toBeTruthy();
    expect(base.getByText("Mejora continua")).toBeTruthy();
    expect(screen.getByText(/Solo las ven tus miembros/)).toBeTruthy();
    expect(screen.getByText("Todavía no agregaste variables propias.")).toBeTruthy();
  });

  it("adds a variable with its example objective and clears the fields", async () => {
    add.mockResolvedValue({ ok: true, variables: [{ id: 1, name: "Inglés", example: "Practicar 20 minutos por día" }] });
    render(<CoachVariablesContainer initialVariables={[]} />);
    const field = screen.getByLabelText("Nueva variable");
    const example = screen.getByLabelText("Objetivo de ejemplo (opcional)");
    fireEvent.change(field, { target: { value: "Inglés" } });
    fireEvent.change(example, { target: { value: "Practicar 20 minutos por día" } });
    fireEvent.click(screen.getByRole("button", { name: "Agregar variable" }));
    await waitFor(() => expect(yours().getByText("Inglés")).toBeTruthy());
    expect(yours().getByText("Ej. Practicar 20 minutos por día")).toBeTruthy();
    expect(add).toHaveBeenCalledWith("Inglés", "Practicar 20 minutos por día");
    expect((field as HTMLInputElement).value).toBe("");
    expect((example as HTMLInputElement).value).toBe("");
  });

  it("says why a variable was refused", async () => {
    add.mockResolvedValue({ ok: false, error: "duplicate" });
    render(<CoachVariablesContainer initialVariables={[]} />);
    fireEvent.change(screen.getByLabelText("Nueva variable"), { target: { value: "Mejora continua" } });
    fireEvent.click(screen.getByRole("button", { name: "Agregar variable" }));
    expect(await screen.findByText("Esa variable ya existe.")).toBeTruthy();
  });

  it("removes a variable", async () => {
    remove.mockResolvedValue({ ok: true, variables: [] });
    render(<CoachVariablesContainer initialVariables={[{ id: 4, name: "Inglés", example: "" }]} />);
    fireEvent.click(yours().getByRole("button", { name: "Quitar Inglés" }));
    await waitFor(() => expect(screen.getByText("Todavía no agregaste variables propias.")).toBeTruthy());
    expect(remove).toHaveBeenCalledWith(4);
  });
});
