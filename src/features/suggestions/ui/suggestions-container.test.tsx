// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const load = vi.fn();
const send = vi.fn();
vi.mock("../infrastructure/suggestion-actions", () => ({
  loadMySuggestions: (...args: unknown[]) => load(...args),
  sendSuggestion: (...args: unknown[]) => send(...args),
}));

import { SuggestionsContainer } from "./suggestions-container";

const sent = { id: 1, body: "Un foro de entrevistas", createdAt: "2026-12-10T15:00:00.000Z" };
const field = () => screen.getByLabelText("¿Qué te gustaría que tenga Deploy?") as HTMLTextAreaElement;
const submit = () => screen.getByRole("button", { name: "Enviar sugerencia" }) as HTMLButtonElement;

describe("SuggestionsContainer", () => {
  beforeEach(() => {
    load.mockReset();
    send.mockReset();
  });
  afterEach(cleanup);

  it("explains what the box is for and lists what the member already sent", async () => {
    load.mockResolvedValue({ ok: true, mine: [sent] });
    render(<SuggestionsContainer />);
    expect(screen.getByRole("heading", { level: 2, name: "Sugerencias" })).toBeTruthy();
    expect(screen.getByText(/la lee el equipo de Deploy/)).toBeTruthy();
    expect(await screen.findByText("Un foro de entrevistas")).toBeTruthy();
    expect(submit().disabled).toBe(true);
  });

  it("sends the text, clears the field and shows the updated list", async () => {
    load.mockResolvedValue({ ok: true, mine: [] });
    send.mockResolvedValue({ ok: true, mine: [sent] });
    render(<SuggestionsContainer />);
    expect(await screen.findByText("Todavía no enviaste sugerencias.")).toBeTruthy();
    fireEvent.change(field(), { target: { value: "Un foro de entrevistas" } });
    fireEvent.click(submit());
    expect(await screen.findByText("¡Gracias! Tu sugerencia llegó al equipo.")).toBeTruthy();
    expect(send).toHaveBeenCalledWith("Un foro de entrevistas");
    expect(field().value).toBe("");
    expect(screen.getByText("Un foro de entrevistas")).toBeTruthy();
  });

  it("keeps the text and says why when sending fails", async () => {
    load.mockResolvedValue({ ok: true, mine: [] });
    send.mockResolvedValue({ ok: false, error: "too_many" });
    render(<SuggestionsContainer />);
    fireEvent.change(field(), { target: { value: "Otra idea" } });
    fireEvent.click(submit());
    expect(await screen.findByText("Ya enviaste muchas sugerencias hoy. Probá de nuevo mañana.")).toBeTruthy();
    expect(field().value).toBe("Otra idea");
  });

  it("says so when the list cannot load", async () => {
    load.mockResolvedValue({ ok: false, error: "failed" });
    render(<SuggestionsContainer />);
    await waitFor(() => expect(screen.getByText("No pudimos cargar tus sugerencias.")).toBeTruthy());
  });
});
